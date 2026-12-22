#!/usr/bin/env bash
# No signing material is available to PR/debug jobs; log safe fixed codes only.
set +x
set -euo pipefail
[[ -n ${ANDROID_KEYSTORE_BASE64:-} && -n ${ANDROID_KEYSTORE_PASSWORD:-} && -n ${ANDROID_KEY_ALIAS:-} ]] || { echo RELEASE_SIGNING_INPUT_MISSING >&2; exit 1; }
: "${RUNNER_TEMP:?RUNNER_TEMP_MISSING}"
umask 077
dir=$(mktemp -d -- "$RUNNER_TEMP/unify-sign.XXXXXXXX")
trap 'rm -rf -- "$dir"' EXIT
export ANDROID_KEYSTORE_PATH="$dir/signing.p12"
if ! printf %s "$ANDROID_KEYSTORE_BASE64" | base64 --decode >"$ANDROID_KEYSTORE_PATH" 2>/dev/null || [[ ! -s "$ANDROID_KEYSTORE_PATH" ]]; then
    echo KEYSTORE_INPUT_INVALID >&2; exit 1
fi
unset ANDROID_KEYSTORE_BASE64
cd android
if ! bash ./gradlew --no-daemon --no-build-cache :app:assembleRelease :app:bundleRelease >/dev/null 2>&1; then
    echo SIGNED_BUILD_FAILED >&2; exit 1
fi
