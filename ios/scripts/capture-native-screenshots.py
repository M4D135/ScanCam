#!/usr/bin/env python3
"""Capture the real iOS app on a disposable simulator, with test-only fixtures.

A hosted XCTest drives eight app views with normal DOM controls. A separate
XCUITest then opens the real Files export selector and checks its accessibility
state. This process captures original OS-native PNGs with simctl. No production
hook is installed; the first eight views survive a failure of the selector phase.
"""
import argparse
import hashlib
import json
from pathlib import Path
import plistlib
import re
import shutil
import struct
import subprocess
import time
import zipfile

ROOT = Path(__file__).resolve().parents[2]
APP_ID = 'fr.estrasse.scancam'
APP_NAMES = {f'{language}-{screen}' for language in ('fr', 'en')
             for screen in ('scanner', 'inventory', 'equipment', 'files')}


def command(arguments, **kwargs):
    return subprocess.run(arguments, cwd=ROOT, check=True, text=True, **kwargs)


def atomic_json(path, value):
    temporary = path.with_suffix(path.suffix + '.tmp')
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n')
    temporary.replace(path)


def targets(configuration):
    if 'TestConfigurations' in configuration:
        for group in configuration['TestConfigurations']:
            yield from group.get('TestTargets', [])
    else:
        for value in configuration.values():
            if isinstance(value, dict) and 'TestBundlePath' in value:
                yield value


def prepare_test_run(args, derived, log, scheme, target_name, opt_in):
    build = ['xcodebuild', 'build-for-testing', '-project', str(ROOT / 'ios/ScanCam.xcodeproj'),
             '-scheme', scheme, '-destination', f'id={args.udid}', '-derivedDataPath', str(derived),
             'SCANCAM_STORE_EDITION=YES', 'CODE_SIGNING_ALLOWED=NO']
    print(f'Building test-only {scheme} harness for {args.label}', flush=True)
    with log.open('a') as stream:
        command(build, stdout=stream, stderr=subprocess.STDOUT)
    matching = []
    for path in sorted((derived / 'Build/Products').glob('*.xctestrun')):
        if path.name.startswith('scancam-screenshots-'):
            continue
        configuration = plistlib.loads(path.read_bytes())
        selected = [target for target in targets(configuration)
                    if Path(target.get('TestBundlePath', '')).name == f'{target_name}.xctest']
        if selected:
            if len(selected) != 1:
                raise RuntimeError(f'Ambiguous {target_name} target in {path.name}')
            matching.append((path, configuration, selected[0]))
    if len(matching) != 1:
        raise RuntimeError(f'Expected one generated configuration for {target_name}, found {len(matching)}')
    path, configuration, target = matching[0]
    target.setdefault('EnvironmentVariables', {})[opt_in] = '1'
    patched = path.with_name(f'scancam-screenshots-{target_name}-{args.label}.xctestrun')
    patched.write_bytes(plistlib.dumps(configuration))
    if target_name == 'ScanCamTests':
        channel_bundle_id = APP_ID
    else:
        # Read the actual generated runner bundle, rather than assuming how
        # this Xcode version forms the .xctrunner identifier or container.
        host_path = target.get('TestHostPath', '').replace('__TESTROOT__', str(path.parent))
        if not host_path or '__' in host_path:
            raise RuntimeError(f'Cannot resolve UI test host path: {host_path!r}')
        host = Path(host_path)
        if not host.is_absolute():
            host = path.parent / host
        info = plistlib.loads((host / 'Info.plist').read_bytes())
        channel_bundle_id = info['CFBundleIdentifier']
        advertised_id = target.get('TestHostBundleIdentifier')
        if advertised_id and advertised_id != channel_bundle_id:
            raise RuntimeError('UI test host bundle identifier does not match its Info.plist')
        if channel_bundle_id == APP_ID:
            raise RuntimeError('The UI test runner must have a separate sandbox from the production app')
    return patched, channel_bundle_id


def app_container(udid, bundle_id):
    result = subprocess.run(['xcrun', 'simctl', 'get_app_container', udid, bundle_id, 'data'],
                            cwd=ROOT, text=True, capture_output=True)
    return Path(result.stdout.strip()) if result.returncode == 0 else None


def prepared_xlsx(udid, proof):
    """Inspect the app's pending export; this does not save it to a destination."""
    container = app_container(udid, APP_ID)
    if container is None:
        raise RuntimeError('Cannot inspect the real app export container')
    files = list((container / 'tmp/exports-v2').glob('*/ScanCam-current-*.xlsx'))
    if len(files) != 1:
        raise RuntimeError(f'Expected one pending XLSX export in the real app, found {len(files)}')
    path = files[0]
    data = path.read_bytes()
    if not 0 < len(data) <= 16 * 1024 * 1024:
        raise RuntimeError('Pending XLSX export has an invalid size')
    with zipfile.ZipFile(path) as workbook:
        if not {'[Content_Types].xml', 'xl/workbook.xml'} <= set(workbook.namelist()):
            raise RuntimeError('Pending export is not an OOXML workbook')
    visible_name = f"{proof.get('filenameLabel', '')} {proof.get('filenameValue', '')}"
    if path.stem not in visible_name:
        raise RuntimeError('Visible selector filename does not match the prepared XLSX')
    return {'name': path.name, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest(),
            'ooxmlWorkbookPresent': True, 'scope': 'temporary native export; no destination save performed'}


def run_phase(args, output, log, report, patched, bundle_id, channel_name,
              test_class, prefix, expected_names, timeout):
    run = ['xcodebuild', 'test-without-building', '-xctestrun', str(patched), '-destination', f'id={args.udid}',
           f'-only-testing:{test_class}', '-parallel-testing-enabled', 'NO',
           '-resultBundlePath', str(output / f'{prefix}.xcresult')]
    seen_ids, seen_names = set(), set()
    channel = None
    started = time.monotonic()
    with log.open('a') as stream:
        process = subprocess.Popen(run, cwd=ROOT, stdout=stream, stderr=subprocess.STDOUT)
        deadline = started + timeout
        try:
            while process.poll() is None:
                if time.monotonic() >= deadline:
                    raise TimeoutError(f'{prefix} test exceeded its deadline')
                if channel is None:
                    container = app_container(args.udid, bundle_id)
                    candidate = container / 'Documents' / channel_name if container else None
                    if candidate and candidate.is_dir():
                        channel = candidate
                if channel is not None and (channel / 'request.json').is_file():
                    value = json.loads((channel / 'request.json').read_text())
                    identifier, name = value['id'], value['name']
                    if not re.fullmatch(r'[a-zA-Z0-9-]{1,100}', identifier) or name not in expected_names:
                        raise RuntimeError(f'Invalid {prefix} screenshot request from test')
                    if identifier not in seen_ids:
                        if name in seen_names:
                            raise RuntimeError(f'Duplicate {prefix} screenshot name: {name}')
                        proof = value['proof']
                        if name == 'en-native-file-picker':
                            required = ('saveActionVisible', 'saveActionEnabled', 'saveActionHittable', 'filenameVisible')
                            if (not all(proof.get(key) is True for key in required)
                                    or proof.get('localDestination') not in ('On My iPhone', 'On My iPad')
                                    or not proof.get('destinationEvidence') or proof.get('saveVerified') is not False):
                                raise RuntimeError('Native selector lacks its required semantic readiness proof')
                            proof = dict(proof, preparedExport=prepared_xlsx(args.udid, proof))
                        screenshot = output / f'{args.label}-{name}.png'
                        command(['xcrun', 'simctl', 'io', args.udid, 'screenshot', '--type=png', str(screenshot)])
                        data = screenshot.read_bytes()
                        if data[:8] != b'\x89PNG\r\n\x1a\n':
                            raise RuntimeError('simctl did not produce a PNG')
                        width, height = struct.unpack('>II', data[16:24])
                        report['screenshots'].append({'file': screenshot.name, 'width': width, 'height': height,
                            'sha256': hashlib.sha256(data).hexdigest(), 'proof': proof})
                        seen_ids.add(identifier)
                        seen_names.add(name)
                        atomic_json(output / 'qa.json', report)
                        ack = channel / f'ack-{identifier}.txt'
                        temporary = ack.with_suffix('.tmp')
                        temporary.write_text(identifier)
                        temporary.replace(ack)
                        print(f'Captured {screenshot.name}: {width}x{height}', flush=True)
                time.sleep(0.15)
            returncode = process.wait()
        finally:
            if process.poll() is None:
                process.terminate()
                try:
                    process.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait(timeout=10)
            if channel is None:
                container = app_container(args.udid, bundle_id)
                channel = container / 'Documents' / channel_name if container else None
            if channel is not None:
                for name in ('done.json', 'failed.json', 'accessibility.txt'):
                    if (channel / name).is_file():
                        shutil.copyfile(channel / name, output / f'{prefix}-{name}')
    if returncode != 0:
        raise RuntimeError(f'{prefix} XCTest failed with status {returncode}; see {log}')
    done = json.loads((output / f'{prefix}-done.json').read_text())
    if done.get('status') != 'passed' or seen_names != expected_names:
        raise RuntimeError(f'{prefix} did not complete all expected captures: {sorted(seen_names)}')
    return done, time.monotonic() - started


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--udid', required=True, help='Dedicated disposable simulator UDID, already created by CI')
    parser.add_argument('--label', required=True, help='Filename label, for example iphone-medium, iphone-large or ipad13')
    parser.add_argument('--output', required=True, type=Path, help='Artifact output directory, relative to repository root or absolute')
    parser.add_argument('--derived-data', default='build/native-screenshots', type=Path)
    parser.add_argument('--timeout', type=int, default=900, help='Combined test-and-capture seconds, excluding the two builds')
    args = parser.parse_args()
    if not re.fullmatch(r'[A-Za-z0-9-]{1,64}', args.udid) or not re.fullmatch(r'[a-z0-9-]{1,40}', args.label):
        parser.error('Invalid simulator UDID or label')
    if args.timeout <= 0:
        parser.error('Timeout must be positive')
    output = (ROOT / args.output).resolve()
    output.mkdir(parents=True, exist_ok=True)
    if (output / 'qa.json').exists():
        parser.error('Output already contains a report; choose a fresh artifact directory')
    derived = (ROOT / args.derived_data).resolve()
    if not (ROOT / 'ios/ScanCam.xcodeproj').exists():
        parser.error('Generate ios/ScanCam.xcodeproj with xcodegen and copy dist/ScanCam.html to ios/ScanCam/Web first')
    subprocess.run(['xcrun', 'simctl', 'boot', args.udid], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    command(['xcrun', 'simctl', 'bootstatus', args.udid, '-b'])
    devices = json.loads(command(['xcrun', 'simctl', 'list', 'devices', 'available', '-j'], capture_output=True).stdout)
    device = next((dict(value, runtime=runtime) for runtime, values in devices['devices'].items()
                   for value in values if value['udid'] == args.udid), {})
    report = {'format': 'scancam-native-screenshots/v1', 'platform': 'ios', 'label': args.label,
              'device': device, 'capture': 'xcrun simctl io screenshot; OS-native PNG; no resizing',
              'fictionalData': True, 'physicalCameraVerified': False, 'storePurchaseVerified': False,
              'nativeFileSaveVerified': False, 'status': 'running', 'appScreenshotsStatus': 'pending',
              'selectorStatus': 'pending', 'screenshots': []}
    log = output / 'xcodebuild.log'
    try:
        report['commit'] = command(['git', 'rev-parse', 'HEAD'], capture_output=True).stdout.strip()
        atomic_json(output / 'qa.json', report)
        report['appScreenshotsStatus'] = 'running'
        hosted, host_id = prepare_test_run(args, derived, log, 'ScanCam', 'ScanCamTests', 'SCANCAM_NATIVE_SCREENSHOTS')
        done, elapsed = run_phase(args, output, log, report, hosted, host_id, 'scancam-native-screenshots',
                                  'ScanCamTests/NativeScreenshotTests', 'test', APP_NAMES, args.timeout)
        if len(done.get('screenshots', [])) != 8:
            raise RuntimeError('Hosted test report does not contain eight app views')
        report['test'] = done
        report['appScreenshotsStatus'] = 'passed'
        report['selectorStatus'] = 'running'
        atomic_json(output / 'qa.json', report)
        remaining = args.timeout - elapsed
        if remaining <= 0:
            raise TimeoutError('No remaining time for the native selector phase')
        # Build after saving the eight app proofs, so even a UI-target compile
        # failure leaves those originals and their completed report available.
        ui_run, runner_id = prepare_test_run(args, derived, log, 'ScanCamCaptureUI', 'ScanCamCaptureUITests',
                                             'SCANCAM_NATIVE_FILE_PICKER')
        selector, _ = run_phase(args, output, log, report, ui_run, runner_id, 'scancam-native-file-picker',
                                 'ScanCamCaptureUITests/NativeFilePickerUITests', 'selector-test',
                                 {'en-native-file-picker'}, remaining)
        if selector.get('postCaptureReadinessVerified') is not True:
            raise RuntimeError('Native selector was not rechecked after the OS screenshot')
        report['selectorTest'] = selector
        report['selectorStatus'] = 'passed'
        report['status'] = 'passed'
    except Exception as error:
        report['status'] = 'failed'
        report['error'] = str(error)
        if report['appScreenshotsStatus'] == 'running':
            report['appScreenshotsStatus'] = 'failed'
        elif report['selectorStatus'] == 'running':
            report['selectorStatus'] = 'failed'
        raise
    finally:
        atomic_json(output / 'qa.json', report)
    print(f"Native iOS screenshots passed: {args.label}, {len(report['screenshots'])} captures", flush=True)


if __name__ == '__main__':
    main()
