#!/usr/bin/env python3
"""Capture the real iOS app on a disposable simulator, with test-only fixtures.

The hosted XCTest drives normal DOM controls. This process captures the OS screen
with simctl, preserving native pixel dimensions. No production hook is installed.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import plistlib
import re
import shutil
import struct
import subprocess
import sys
import time

ROOT = Path(__file__).resolve().parents[2]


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


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--udid', required=True, help='Dedicated disposable simulator UDID, already created by CI')
    parser.add_argument('--label', required=True, help='Filename label, for example iphone-medium, iphone-large or ipad13')
    parser.add_argument('--output', required=True, type=Path, help='Artifact output directory, relative to repository root or absolute')
    parser.add_argument('--derived-data', default='build/native-screenshots', type=Path)
    parser.add_argument('--timeout', type=int, default=900, help='Maximum test-and-capture seconds, excluding build')
    args = parser.parse_args()
    if not re.fullmatch(r'[A-Za-z0-9-]{1,64}', args.udid) or not re.fullmatch(r'[a-z0-9-]{1,40}', args.label):
        parser.error('Invalid simulator UDID or label')
    output = (ROOT / args.output).resolve()
    output.mkdir(parents=True, exist_ok=True)
    if (output / 'qa.json').exists():
        parser.error('Output already contains a report; choose a fresh artifact directory')
    derived = (ROOT / args.derived_data).resolve()
    project = ROOT / 'ios/ScanCam.xcodeproj'
    if not project.exists():
        parser.error('Generate ios/ScanCam.xcodeproj with xcodegen and copy dist/ScanCam.html to ios/ScanCam/Web first')
    subprocess.run(['xcrun', 'simctl', 'boot', args.udid], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    command(['xcrun', 'simctl', 'bootstatus', args.udid, '-b'])
    log = output / 'xcodebuild.log'
    build = ['xcodebuild', 'build-for-testing', '-project', str(project), '-scheme', 'ScanCam',
             '-destination', f'id={args.udid}', '-derivedDataPath', str(derived),
             'SCANCAM_STORE_EDITION=YES', 'CODE_SIGNING_ALLOWED=NO']
    print(f'Building test-only screenshot harness for {args.label}', flush=True)
    with log.open('w') as stream:
        command(build, stdout=stream, stderr=subprocess.STDOUT)
    available = sorted((derived / 'Build/Products').glob('*.xctestrun'))
    available = [path for path in available if not path.name.startswith('scancam-screenshots-')]
    if len(available) != 1:
        raise RuntimeError(f'Expected one generated xctestrun file, found {len(available)}')
    configuration = plistlib.loads(available[0].read_bytes())
    matched = 0
    for target in targets(configuration):
        if 'ScanCamTests' in str(target.get('TestBundlePath', '')):
            target.setdefault('EnvironmentVariables', {})['SCANCAM_NATIVE_SCREENSHOTS'] = '1'
            matched += 1
    if matched != 1:
        raise RuntimeError(f'Expected one hosted test target, found {matched}')
    patched = available[0].with_name(f'scancam-screenshots-{args.label}.xctestrun')
    patched.write_bytes(plistlib.dumps(configuration))
    run = ['xcodebuild', 'test-without-building', '-xctestrun', str(patched), '-destination', f'id={args.udid}',
           '-only-testing:ScanCamTests/NativeScreenshotTests', '-parallel-testing-enabled', 'NO',
           '-resultBundlePath', str(output / 'screenshots.xcresult')]
    devices = json.loads(command(['xcrun', 'simctl', 'list', 'devices', 'available', '-j'], capture_output=True).stdout)
    device = next((dict(value, runtime=runtime) for runtime, values in devices['devices'].items()
                   for value in values if value['udid'] == args.udid), {})
    report = {'format': 'scancam-native-screenshots/v1', 'platform': 'ios', 'label': args.label,
              'device': device, 'capture': 'xcrun simctl io screenshot; OS-native PNG; no resizing',
              'fictionalData': True, 'physicalCameraVerified': False, 'storePurchaseVerified': False,
              'nativeFileSaveVerified': False, 'status': 'running', 'screenshots': []}
    seen = set()
    channel = None
    try:
        report['commit'] = command(['git', 'rev-parse', 'HEAD'], capture_output=True).stdout.strip()
        with log.open('a') as stream:
            process = subprocess.Popen(run, cwd=ROOT, stdout=stream, stderr=subprocess.STDOUT)
            deadline = time.monotonic() + args.timeout
            try:
                while process.poll() is None:
                    if time.monotonic() >= deadline:
                        process.terminate()
                        raise TimeoutError('Native screenshot test exceeded its deadline')
                    if channel is None:
                        container = subprocess.run(['xcrun', 'simctl', 'get_app_container', args.udid, 'fr.estrasse.scancam', 'data'],
                                                   cwd=ROOT, text=True, capture_output=True)
                        if container.returncode == 0:
                            candidate = Path(container.stdout.strip()) / 'Documents/scancam-native-screenshots'
                            if candidate.is_dir():
                                channel = candidate
                    if channel is not None:
                        request = channel / 'request.json'
                        if request.is_file():
                            value = json.loads(request.read_text())
                            identifier, name = value['id'], value['name']
                            if not re.fullmatch(r'[a-zA-Z0-9-]{1,100}', identifier) or not re.fullmatch(r'(fr|en)-[a-z-]+', name):
                                raise RuntimeError('Invalid screenshot request from test')
                            if identifier not in seen:
                                screenshot = output / f'{args.label}-{name}.png'
                                command(['xcrun', 'simctl', 'io', args.udid, 'screenshot', '--type=png', str(screenshot)])
                                data = screenshot.read_bytes()
                                if data[:8] != b'\x89PNG\r\n\x1a\n':
                                    raise RuntimeError('simctl did not produce a PNG')
                                width, height = struct.unpack('>II', data[16:24])
                                report['screenshots'].append({'file': screenshot.name, 'width': width, 'height': height,
                                    'sha256': hashlib.sha256(data).hexdigest(), 'proof': value['proof']})
                                seen.add(identifier)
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
        if channel is not None:
            for name in ['done.json', 'failed.json']:
                if (channel / name).exists():
                    shutil.copyfile(channel / name, output / f'test-{name}')
        if returncode != 0:
            raise RuntimeError(f'XCTest failed with status {returncode}; see {log}')
        done = json.loads((output / 'test-done.json').read_text())
        if done.get('status') != 'passed' or len(seen) != 9:
            raise RuntimeError('Expected eight app screenshots and one actual native export selector')
        report['test'] = done
        report['status'] = 'passed'
    except Exception as error:
        report['status'] = 'failed'
        report['error'] = str(error)
        raise
    finally:
        atomic_json(output / 'qa.json', report)
    print(f'Native iOS screenshots passed: {args.label}, {len(seen)} captures', flush=True)


if __name__ == '__main__':
    main()
