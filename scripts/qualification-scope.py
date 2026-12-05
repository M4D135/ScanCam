#!/usr/bin/env python3
"""Select unchanged-source proofs to keep, and changed-source proofs to rerun.

A manual run, unknown diff, shared code, dependency or routing change runs all
jobs. Only known platform/test paths can narrow qualification. This controls
execution, not success: each selected job remains blocking.
"""
import json
import os
from pathlib import Path
import re
import subprocess
import sys

IOS_TARGETS = ['iphone-medium', 'iphone-large', 'ipad13']
IOS_ALL = [('build', 'iphone-medium'), *[('screenshots', target) for target in IOS_TARGETS],
           ('storekit', 'iphone-medium')]
STOREKIT_TEST = {'ios/ScanCamTests/StoreKitIntegrationTests.swift',
                 'ios/ScanCamTests/Fixtures/ScanCamLocal.storekit'}
SCREENSHOT_TEST = {'ios/ScanCamTests/NativeScreenshotTests.swift',
                   'ios/ScanCamTests/Fixtures/native-screenshots.js',
                   'ios/ScanCamTests/Fixtures/qr-demo.png',
                   'ios/scripts/capture-native-screenshots.py'}


def select(paths):
    selected = {'web': False, 'android': False, 'windows': False}
    ios = set()
    for path in paths:
        if path.startswith('windows/'):
            selected['windows'] = True
        elif path.startswith('android/'):
            selected['android'] = True
        elif path in STOREKIT_TEST:
            ios.add(('storekit', 'iphone-medium'))
        elif path in SCREENSHOT_TEST:
            ios.update(('screenshots', target) for target in IOS_TARGETS)
        elif path.startswith('ios/') or path == '.github/workflows/qualify-ios.yml':
            ios.update(IOS_ALL)
        elif path.endswith('.md') and (path.startswith('docs/commercial/') or path.startswith('docs/reprise/')):
            continue
        else:
            return {key: True for key in selected}, IOS_ALL
    return selected, [entry for entry in IOS_ALL if entry in ios]


def changed_paths():
    # Explicit paths are useful for reviewing the selector without a runner.
    if len(sys.argv) > 1:
        return sys.argv[1:]
    if os.environ.get('GITHUB_EVENT_NAME') != 'push':
        return ['<full qualification>']
    try:
        event = json.loads(Path(os.environ['GITHUB_EVENT_PATH']).read_text())
        before, after = event.get('before', ''), os.environ.get('GITHUB_SHA', '')
        if any(not re.fullmatch(r'[0-9a-f]{40}', value) or value == '0' * 40 for value in [before, after]):
            return ['<full qualification>']
        result = subprocess.check_output(['git', 'diff', '--name-only', '-z', before, after, '--'])
        return [path for path in result.decode('utf-8').split('\0') if path]
    except (KeyError, OSError, ValueError, UnicodeError, subprocess.CalledProcessError):
        # A missing baseline must never silently omit a platform.
        return ['<full qualification>']


if __name__ == '__main__':
    paths = changed_paths()
    selected, ios = select(paths)
    outputs = {key: str(value).lower() for key, value in selected.items()}
    outputs['ios'] = str(bool(ios)).lower()
    # Keep a valid matrix even when its job is skipped by the ios=false gate.
    outputs['ios_matrix'] = json.dumps({'include': [{'mode': mode, 'target': target}
                                                   for mode, target in ios or IOS_ALL]}, separators=(',', ':'))
    if os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf-8') as output:
            output.write(''.join(f'{key}={value}\n' for key, value in outputs.items()))
    print(json.dumps({'changedPaths': len(paths), 'selected': selected, 'ios': ios}, ensure_ascii=False))
