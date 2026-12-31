/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs'

/** Source files as text, for rules about the code itself. Vitest does not hand out the text of CSS modules. */
export function sourceFiles(dirs: string[], wanted: RegExp): { path: string; text: string }[] {
  return dirs
    .flatMap((dir) =>
      readdirSync(dir, { recursive: true, encoding: 'utf8' }).map((name) => `${dir}/${name}`),
    )
    .filter((path) => wanted.test(path) && !/\.test\.tsx?$/.test(path))
    .map((path) => ({ path, text: readFileSync(path, 'utf8') }))
}
