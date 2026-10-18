#!/bin/sh
# Use a compatible Node without changing the operator's system-wide default.
set -eu
repo_root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
runtime_node=${AISLEMARKER_NODE_BIN:-/home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node}
if [ ! -x "$runtime_node" ]; then
    runtime_node=$(command -v node)
fi
if ! "$runtime_node" -e 'if (Number(process.versions.node.split(".")[0]) !== 24) process.exit(1)'; then
    echo 'Node 24 is required. Set AISLEMARKER_NODE_BIN to a compatible Node executable.' >&2
    exit 1
fi
PATH="$(dirname -- "$runtime_node"):$PATH"
export PATH
exec npm --prefix "$repo_root/runtime" "$@"
