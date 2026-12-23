import {execFileSync} from 'node:child_process'
execFileSync(process.env.RUSTC || 'rustc', [
  'poker.rs', '--edition=2021', '--crate-type=cdylib', '--target=wasm32-unknown-unknown',
  '-Copt-level=3', '-Cpanic=abort', '-Cstrip=symbols', '-o', 'public/poker.wasm'
], {stdio:'inherit'})
