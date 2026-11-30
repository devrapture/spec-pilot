// Checks a pull request description against the contract in
// .github/pull_request_template.md. Dependency-free, so CI can run it
// without installing packages.
//
// Usage:
//   PR_BODY="..." node scripts/check-pr.mjs
//   node scripts/check-pr.mjs --body-file pr.md
//
// Changed files come from `git diff --name-only $PR_BASE_SHA...$PR_HEAD_SHA`
// (defaults: origin/staging...HEAD).

import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const REQUIRED_SECTIONS = [
  'What changed',
  'Why',
  'Scope',
  'Checks',
  'Verification',
  'Documentation',
  'Risk and follow-up',
]

const PROSE_SECTIONS = [
  'What changed',
  'Why',
  'Verification',
  'Risk and follow-up',
]

const FEATURE_DOC_DONE = 'I added or updated the matching feature doc'
const FEATURE_DOC_SKIPPED = 'No feature doc change is needed'
const README_BOX = 'I updated the README'

const SOURCE_FILE = /^apps\/[^/]+\/src\//
const GENERATED_FILES = new Set(['apps/web/src/routeTree.gen.ts'])
const FEATURE_DOC = /^docs\/features\/(?!README\.md$|_template\.md$)[^/]+\.md$/

function stripComments(text) {
  return text.replace(/<!--[\s\S]*?(-->|$)/g, '')
}

export function parseSections(body) {
  const sections = new Map()
  let current = null
  for (const line of stripComments(body).split(/\r?\n/)) {
    const heading = line.match(/^##\s+(.+?)\s*$/)
    if (heading) {
      current = heading[1].toLowerCase()
      sections.set(current, [])
    } else if (current) {
      sections.get(current).push(line)
    }
  }
  return new Map(
    [...sections].map(([name, lines]) => [name, lines.join('\n').trim()]),
  )
}

export function parseCheckboxes(text) {
  const boxes = []
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*[-*]\s+\[([ xX])\]\s+(.*)$/)
    if (match) {
      boxes.push({ checked: match[1] !== ' ', label: match[2].trim() })
    }
  }
  return boxes
}

function findBox(boxes, prefix) {
  return boxes.find((box) => box.label.startsWith(prefix))
}

export function checkPullRequest({ body, changedFiles }) {
  const errors = []
  const sections = parseSections(body ?? '')
  const section = (name) => sections.get(name.toLowerCase())

  for (const name of REQUIRED_SECTIONS) {
    if (section(name) === undefined) {
      errors.push(`Missing the "## ${name}" section from the PR template.`)
    }
  }
  if (errors.length > 0) return errors

  for (const name of PROSE_SECTIONS) {
    if (section(name) === '') {
      errors.push(
        `"${name}" is empty. Write it, or write "None" if it does not apply.`,
      )
    }
  }

  for (const box of parseCheckboxes(section('Scope'))) {
    if (!box.checked) {
      errors.push(
        `Scope: tick "${box.label}", or fix the pull request so it is true.`,
      )
    }
  }

  const inconclusive = /\bINCONCLUSIVE\b/.test(section('Verification'))
  for (const box of parseCheckboxes(section('Checks'))) {
    if (!box.checked && !inconclusive) {
      errors.push(
        `Checks: "${box.label}" is not ticked. Run it, or explain in Verification and write INCONCLUSIVE.`,
      )
    }
  }

  const docBoxes = parseCheckboxes(section('Documentation'))
  const readme = findBox(docBoxes, README_BOX)
  if (readme && !readme.checked) {
    errors.push(`Documentation: tick "${readme.label}".`)
  }

  const sourceChanged = changedFiles.some(
    (file) => SOURCE_FILE.test(file) && !GENERATED_FILES.has(file),
  )
  const docChanged = changedFiles.some((file) => FEATURE_DOC.test(file))
  const docDone = findBox(docBoxes, FEATURE_DOC_DONE)
  const docSkipped = findBox(docBoxes, FEATURE_DOC_SKIPPED)
  const skipReason = docSkipped?.label.split(/reason:/i)[1]?.trim() ?? ''

  if (docDone?.checked && !docChanged) {
    errors.push(
      'Documentation: the feature doc box is ticked, but no file in docs/features/ changed.',
    )
  }
  if (docSkipped?.checked && skipReason === '') {
    errors.push(
      'Documentation: give a reason after "Reason:" for why no feature doc change is needed.',
    )
  }
  if (sourceChanged && !docChanged && !docSkipped?.checked) {
    errors.push(
      'Documentation: this pull request changes app code under apps/*/src/ but no feature doc. Update the matching doc in docs/features/, or tick "No feature doc change is needed" and give the reason.',
    )
  }

  return errors
}

function readBody(argv) {
  const index = argv.indexOf('--body-file')
  if (index !== -1) return readFileSync(argv[index + 1], 'utf8')
  return process.env.PR_BODY ?? ''
}

function readChangedFiles() {
  const base = process.env.PR_BASE_SHA || 'origin/staging'
  const head = process.env.PR_HEAD_SHA || 'HEAD'
  const output = execFileSync(
    'git',
    ['diff', '--name-only', `${base}...${head}`],
    {
      encoding: 'utf8',
    },
  )
  return output.split('\n').filter(Boolean)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const errors = checkPullRequest({
    body: readBody(process.argv),
    changedFiles: readChangedFiles(),
  })
  if (errors.length > 0) {
    console.error('The pull request description does not meet the contract:\n')
    for (const error of errors) console.error(`- ${error}`)
    console.error(
      '\nEdit the description to re-run this check. See CONTRIBUTING.md.',
    )
    process.exit(1)
  }
  console.log('The pull request description meets the contract.')
}
