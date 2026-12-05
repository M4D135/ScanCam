#!/usr/bin/env python3
"""Inspect the fixed CI12 archive on macOS, without launching an app or test.

Official argument references:
https://github.com/actions/download-artifact
https://developer.apple.com/documentation/xcode/xcode-command-line-tool-reference
https://developer.apple.com/documentation/xcode-release-notes/xcode-16_3-release-notes
https://developer.apple.com/videos/play/wwdc2022/10119/
Native Apple help is also checked and saved before running the decoding commands.
"""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import signal
import stat
import subprocess
import sys
import time
import urllib.request
import zipfile

REPO = "M4D135/ScanCam"
BRANCH = "work/scancam-commercial-2-99"
COMMIT = "6d446c2a62ec1fb82d0a05bc3cb4169e090ca11b"
RUN, JOB, ARTIFACT = 47497492170, 145603797036, 15923352207
NAME = f"ScanCam-ios-storekit-{COMMIT}"
ZIP_BYTES = 62442993
ZIP_SHA = "b53073ea8dcf7a1bbb733ebf7aa1ec1958752c66cc711af1b2613277dcbb40da"
LOG = Path("tmp/scancam-ios-storekit.log")
LOG_SHA = "3178ce1ea537a8c63073e9a784d2c0f21ac3bb0d861d79ad1d60a38ecd4ba0de"
RESULT = Path("Users/runner/work/ScanCam/ScanCam/build/sim/Logs/Test/"
              "Test-ScanCam-2026.12.05_08-08-54-+0000.xcresult")
START, END = "2026-12-05 08:12:55", "2026-12-05 08:13:35"
PREDICATE = ('process CONTAINS[c] "storekit" OR subsystem CONTAINS[c] "storekit" '
             'OR sender CONTAINS[c] "StoreKit"')
MAX_ARTIFACT = 16 * 1024 * 1024


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def digest(path):
    value = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            value.update(block)
    return value.hexdigest()


def clipped(value, limit=2048):
    text = re.sub(r"\beyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+",
                  "[signed token omitted]", str(value))
    text = re.sub(r"[\w.+%-]+@[\w.-]+\.[A-Za-z]{2,}", "[email omitted]", text)
    data = text.encode()
    return text if len(data) <= limit else data[:limit].decode(errors="ignore") + " [truncated]"


def write_json(path, value):
    data = (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode()
    require(len(data) <= MAX_ARTIFACT // 2, "Diagnostic JSON exceeds its bound")
    temporary = path.with_suffix(".tmp")
    temporary.write_bytes(data)
    temporary.replace(path)


def api(path):
    token = os.environ.get("SCANCAM_DIAGNOSTIC_GITHUB_TOKEN")
    require(bool(token), "The read-only GitHub token is missing")
    request = urllib.request.Request(f"https://api.github.com/repos/{REPO}/{path}", headers={
        "Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "ScanCam-CI12-diagnostic"})
    with urllib.request.urlopen(request, timeout=30) as response:
        data = response.read(1024 * 1024 + 1)
    require(len(data) <= 1024 * 1024, "GitHub metadata exceeds its bound")
    return json.loads(data)


def metadata(output):
    require(os.environ.get("GITHUB_REPOSITORY") == REPO, "Unexpected diagnostic repository")
    artifact, run, job = api(f"actions/artifacts/{ARTIFACT}"), api(f"actions/runs/{RUN}"), api(f"actions/jobs/{JOB}")
    require(artifact.get("id") == ARTIFACT and artifact.get("name") == NAME
            and artifact.get("size_in_bytes") == ZIP_BYTES and artifact.get("digest") == f"sha256:{ZIP_SHA}"
            and artifact.get("expired") is False, "Unexpected or expired artifact identity")
    origin = artifact.get("workflow_run", {})
    require(origin.get("id") == RUN and origin.get("head_sha") == COMMIT
            and origin.get("head_branch") == BRANCH, "Artifact is not from the expected CI12 commit")
    require(run.get("id") == RUN and run.get("head_sha") == COMMIT and run.get("head_branch") == BRANCH
            and run.get("repository", {}).get("full_name") == REPO, "Unexpected source run")
    require(job.get("id") == JOB and job.get("run_id") == RUN
            and job.get("name") == "ios-storekit-iphone-medium / qualify"
            and job.get("status") == "completed" and job.get("conclusion") == "failure",
            "Unexpected source StoreKit job")
    require(not (output / "source-metadata.json").exists(), "Previous metadata must be preserved")
    write_json(output / "source-metadata.json", {
        "repository": REPO, "runID": RUN, "jobID": JOB, "commit": COMMIT, "branch": BRANCH,
        "jobConclusion": "failure", "artifactID": ARTIFACT, "artifactName": NAME,
        "artifactBytes": ZIP_BYTES, "artifactSha256": ZIP_SHA,
        "artifactCreatedAt": artifact.get("created_at"), "artifactExpiresAt": artifact.get("expires_at"),
        "artifactURL": f"https://github.com/{REPO}/actions/runs/{RUN}/artifacts/{ARTIFACT}",
        "expectedLog": LOG.as_posix(), "expectedLogSha256": LOG_SHA,
        "expectedResult": RESULT.as_posix(), "metadataVerified": True,
        "diagnosticCommit": os.environ.get("GITHUB_SHA")})
    print("Fixed CI12 artifact metadata verified.")


def verify_archive(download, work, output, report):
    source = json.loads((output / "source-metadata.json").read_text())
    require(source.get("metadataVerified") is True and source.get("artifactID") == ARTIFACT
            and source.get("runID") == RUN and source.get("commit") == COMMIT
            and source.get("artifactSha256") == ZIP_SHA, "Verified metadata is missing or inconsistent")
    require(download.is_dir() and not download.is_symlink(), "Invalid download directory")
    entries = list(download.rglob("*"))
    require(len(entries) <= 20 and not any(p.is_symlink() for p in entries), "Unexpected download structure")
    files = [p for p in entries if p.is_file()]
    require(len(files) == 1, "The official action must supply exactly one original ZIP")
    require(files[0].stat().st_size == ZIP_BYTES and digest(files[0]) == ZIP_SHA, "CI12 ZIP digest differs")
    work.mkdir(parents=True, exist_ok=False)
    extracted = work / "source"
    extracted.mkdir()
    with zipfile.ZipFile(files[0]) as bundle:
        members, names = bundle.infolist(), set()
        require(len(members) <= 5000 and sum(m.file_size for m in members) <= 256 * 1024 * 1024,
                "Archive exceeds its extraction bounds")
        for member in members:
            path = PurePosixPath(member.filename)
            require(not path.is_absolute() and ".." not in path.parts and "\\" not in member.filename,
                    "Unsafe path in artifact")
            require(member.filename not in names and not stat.S_ISLNK(member.external_attr >> 16),
                    "Duplicate or symbolic-link artifact entry")
            names.add(member.filename)
            require(path == PurePosixPath(LOG.as_posix()) or path == PurePosixPath(RESULT.as_posix())
                    or PurePosixPath(RESULT.as_posix()) in path.parents, "Unexpected artifact member")
            require(member.file_size <= 64 * 1024 * 1024, "Artifact member exceeds its bound")
        bundle.extractall(extracted)
    log, result = extracted / LOG, extracted / RESULT
    require(log.is_file() and digest(log) == LOG_SHA, "CI12 journal identity differs")
    require(result.is_dir() and (result / "Info.plist").is_file(), "Expected xcresult is missing")
    text = log.read_text()
    require("Test Suite 'StoreKitIntegrationTests' started at 2026-12-05 08:13:05.735." in text
            and "failed (25.609 seconds)" in text and "** TEST FAILED **" in text, "Unexpected test journal")
    events = [json.loads(line.split("SCANCAM_LOCAL_STOREKIT ", 1)[1])
              for line in text.splitlines() if "SCANCAM_LOCAL_STOREKIT " in line]
    require(len(events) == 16 and events[-1]["stage"] == "cleanup"
            and events[-1]["entitlement"]["transactions"] == [], "Unexpected local trace or cleanup")
    report.update(sourceVerified=True, sourceFiles=len(members), sourceJournalSha256=LOG_SHA, localTrace=events)
    return result


def tool(name, command, work, report, timeout=60, cap=65536, expected_codes=(0,)):
    out, err = work / f"{name}.stdout", work / f"{name}.stderr"
    started = time.monotonic()
    with out.open("wb") as stdout, err.open("wb") as stderr:
        process = subprocess.Popen(command, stdout=stdout, stderr=stderr, start_new_session=True,
                                   env=dict(os.environ, TZ="UTC", LC_ALL="C"))
        try:
            while process.poll() is None:
                require(time.monotonic() - started < timeout, f"{name} exceeded its time bound")
                require(out.stat().st_size + err.stat().st_size <= cap, f"{name} exceeded its output bound")
                time.sleep(0.1)
        finally:
            if process.poll() is None:
                os.killpg(process.pid, signal.SIGKILL)
                process.wait(timeout=10)
    require(out.stat().st_size + err.stat().st_size <= cap, f"{name} exceeded its output bound")
    report["tools"].append({"name": name, "returnCode": process.returncode,
                            "stdoutBytes": out.stat().st_size, "stdoutSha256": digest(out),
                            "stderr": clipped(err.read_text(errors="replace"))})
    require(process.returncode in expected_codes, f"{name} failed with code {process.returncode}")
    return out, err


def read_events(path, archive, report):
    raw_text = path.read_text()
    beginning = re.match(r"[ \t\r\n]*", raw_text).end()
    rows, ending = json.JSONDecoder().raw_decode(raw_text, beginning)
    require(isinstance(rows, list), "Unified log did not return a JSON event array")
    suffix = raw_text[ending:]
    trailing = suffix.strip(" \t\r\n")
    details = {"name": archive, "rawJsonBytes": path.stat().st_size,
               "rawJsonSha256": digest(path), "jsonValueEndCharacter": ending,
               "completeJsonDocument": not trailing}
    if trailing:
        # Preserve evidence of an unknown suffix; it must still fail the diagnostic.
        details["unparsedSuffix"] = {"characters": len(suffix), "utf8Bytes": len(suffix.encode()),
                                     "sha256": hashlib.sha256(suffix.encode()).hexdigest(),
                                     "excerpt": clipped(suffix), "excerptBytesLimit": 2048,
                                     "excerptTruncated": len(suffix.encode()) > 2048}
    report["archives"].append(details)
    start = datetime.fromisoformat(START).replace(tzinfo=timezone.utc)
    end = datetime.fromisoformat(END).replace(tzinfo=timezone.utc)
    events = []
    for row in rows:
        require(isinstance(row, dict), "Unexpected unified-log record")
        if "eventMessage" not in row:
            continue
        date = datetime.fromisoformat(str(row.get("timestamp")).replace("Z", "+00:00"))
        require(date.tzinfo is not None and start <= date <= end, "Record outside the exact UTC interval")
        process = Path(str(row.get("processImagePath", row.get("process", "")))).name
        sender = str(row.get("senderImagePath", row.get("sender", "")))
        subsystem = str(row.get("subsystem", ""))
        require(any("storekit" in value.lower() for value in (process, sender, subsystem)),
                "Record outside the StoreKit predicate")
        events.append({"timestampUTC": date.astimezone(timezone.utc).isoformat(), "archive": archive,
                       "process": clipped(process, 128), "processID": row.get("processID"),
                       "sender": clipped(Path(sender).name, 128), "subsystem": clipped(subsystem, 256),
                       "category": clipped(row.get("category", ""), 256),
                       "messageType": clipped(row.get("messageType", ""), 64),
                       "message": clipped(row["eventMessage"]),
                       "messageTruncated": len(str(row["eventMessage"]).encode()) > 2048})
    details["matchingRecords"] = len(events)
    return events


def inspect(args, output):
    report = {"format": "scancam-storekit-ci12-diagnostics/v1", "status": "running",
              "sourceRunID": RUN, "sourceJobID": JOB, "sourceArtifactID": ARTIFACT, "sourceCommit": COMMIT,
              "intervalUTC": {"start": START, "end": END}, "predicate": PREDICATE, "tools": [], "archives": [],
              "nativeTestReexecuted": False, "sourceTestConclusion": "failure"}
    try:
        work = args.work_directory.resolve()
        result = verify_archive(args.download_directory.resolve(), work, output, report)
        if args.verify_only:
            report["status"] = "identity_verified_only"
            return
        require(sys.platform == "darwin", "Native diagnostic decoding requires macOS")
        version, _ = tool("xcode-version", ["xcodebuild", "-version"], work, report)
        report["xcode"] = clipped(version.read_text(), 1024)
        require("Xcode 26.2" in report["xcode"] and "17C52" in report["xcode"], "Expected the CI12 Xcode version")
        help_dir = output / "tool-help"
        help_dir.mkdir()
        for name, command, flags, expected_codes in [
                ("xcresult-export", ["xcrun", "xcresulttool", "help", "export", "diagnostics"],
                 ("--path", "--output-path"), (0,)),
                ("log-show", ["/usr/bin/log", "help", "show"],
                 ("usage: log show [options] <archive>", "--start", "--end", "--predicate", "--style",
                  "--timezone", "--[no-]info", "--[no-]debug"), (0, 64))]:
            # macOS log's help returns EX_USAGE (64); actual decoding still requires 0.
            out, err = tool(f"{name}-help", command, work, report, expected_codes=expected_codes)
            help_text = out.read_text() + err.read_text()
            require(all(flag in help_text for flag in flags), f"Required Apple CLI option missing for {name}")
            (help_dir / f"{name}.txt").write_text(help_text)
        exported = work / "exported-diagnostics"
        tool("xcresult-export", ["xcrun", "xcresulttool", "export", "diagnostics",
             "--path", str(result), "--output-path", str(exported)], work, report, timeout=150)
        entries = list(exported.rglob("*"))
        require(len(entries) <= 10000 and not any(p.is_symlink() for p in entries),
                "Unexpected exported diagnostic structure")
        require(sum(p.stat().st_size for p in entries if p.is_file()) <= 1024 * 1024 * 1024,
                "Exported diagnostics exceed the temporary-directory bound")
        archives = sorted(p for p in entries if p.is_dir() and p.suffix == ".logarchive")
        require(0 < len(archives) <= 4, "Expected between one and four existing logarchives")
        events = []
        for index, archive in enumerate(archives):
            raw, _ = tool(f"log-show-{index}", [
                "/usr/bin/log", "show", "--style", "json",
                "--start", START, "--end", END, "--timezone", "UTC", "--info", "--debug",
                "--predicate", PREDICATE, str(archive)], work, report, timeout=90, cap=32 * 1024 * 1024)
            events.extend(read_events(raw, archive.relative_to(exported).as_posix(), report))
        events.sort(key=lambda event: (event["timestampUTC"], event["archive"]))
        total = len(events)
        if total > 2000:
            events = events[:1000] + events[-1000:]
        unparsed = sum(not archive["completeJsonDocument"] for archive in report["archives"])
        write_json(output / "storekit-events.json", {
            "intervalUTC": report["intervalUTC"], "predicate": PREDICATE,
            "totalMatchingRecords": total, "includedRecords": len(events), "recordsTruncated": total > 2000,
            "decodingComplete": unparsed == 0, "archivesWithUnparsedSuffix": unparsed,
            "messagesMayBeRedactedOrTruncated": True, "events": events})
        report.update(status="decoded" if total else "decoded_no_matching_storekit_records",
                      matchingRecords=total, includedRecords=len(events), recordsTruncated=total > 2000,
                      archivesWithUnparsedSuffix=unparsed,
                      causeEstablishedAutomatically=False)
        if unparsed:
            report["status"] = "incomplete_unparsed_suffix"
            raise RuntimeError("Native log output has an unknown suffix; validated first-document events were preserved")
    except Exception as error:
        if report["status"] != "incomplete_unparsed_suffix":
            report["status"] = "failed"
        report["error"] = clipped(error)
        raise
    finally:
        write_json(output / "summary.json", report)
        require(sum(p.stat().st_size for p in output.rglob("*") if p.is_file()) <= MAX_ARTIFACT,
                "Combined diagnostic artifact exceeds its bound")
        print(f"CI12 diagnostic: {report['status']}; {report.get('matchingRecords', 0)} StoreKit records. "
              "The native test was not rerun.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("metadata", "inspect"))
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--download-directory", type=Path)
    parser.add_argument("--work-directory", type=Path)
    parser.add_argument("--verify-only", action="store_true", help="Verify the archive without native decoding")
    args = parser.parse_args()
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    if args.mode == "metadata":
        metadata(output)
    else:
        if args.download_directory is None or args.work_directory is None:
            parser.error("inspect requires --download-directory and --work-directory")
        inspect(args, output)


if __name__ == "__main__":
    try:
        main()
    except Exception as failure:
        print(f"CI12 diagnostic failed: {clipped(failure)}", file=sys.stderr)
        sys.exit(1)
