import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import { checkPullRequest } from './check-pr.mjs'

const template = readFileSync(
  new URL('../.github/pull_request_template.md', import.meta.url),
  'utf8',
)

const validBody = `## What changed

The status page refreshes every 30 seconds.

## Why

Closes #12.

## Scope

- [x] This pull request targets \`staging\`.
- [x] The diff contains one focused change.

## Checks

- [x] \`pnpm lint\`
- [x] \`pnpm typecheck\`
- [x] \`pnpm build\`
- [x] I ran the affected app and checked the change works, or marked it
      \`INCONCLUSIVE\` below.

## Verification

Ran \`pnpm dev\`, stopped the API, and saw the page switch to Unavailable.

## Documentation

- [x] I added or updated the matching feature doc in \`docs/features/\`.
- [ ] No feature doc change is needed. Reason:
- [x] I updated the README for new environment variables, scripts or setup
      steps, or none were needed.

## Risk and follow-up

None
`

const sourceAndDoc = [
  'apps/web/src/routes/index.tsx',
  'docs/features/api-status-page.md',
]

function check(body, changedFiles = sourceAndDoc) {
  return checkPullRequest({ body, changedFiles })
}

describe('checkPullRequest', () => {
  it('accepts a complete description', () => {
    assert.deepEqual(check(validBody), [])
  })

  it('rejects the unedited template', () => {
    assert.notDeepEqual(check(template, []), [])
  })

  it('rejects an empty description', () => {
    const errors = check('')
    assert.equal(errors.length, 7)
    assert.match(errors[0], /Missing the "## What changed" section/)
  })

  it('rejects a prose section that only has a comment', () => {
    const body = validBody.replace('Closes #12.', '<!-- Link the issue. -->')
    assert.deepEqual(check(body), [
      '"Why" is empty. Write it, or write "None" if it does not apply.',
    ])
  })

  it('rejects an unticked scope box', () => {
    const body = validBody.replace('- [x] The diff', '- [ ] The diff')
    assert.match(check(body)[0], /^Scope: tick "The diff contains/)
  })

  it('rejects an unticked check without INCONCLUSIVE', () => {
    const body = validBody.replace('- [x] `pnpm build`', '- [ ] `pnpm build`')
    assert.match(check(body)[0], /^Checks: "`pnpm build`" is not ticked/)
  })

  it('accepts an unticked check when Verification says INCONCLUSIVE', () => {
    const body = validBody
      .replace('- [x] `pnpm build`', '- [ ] `pnpm build`')
      .replace(
        'saw the page',
        'build INCONCLUSIVE: no Node 26 locally. Saw the page',
      )
    assert.deepEqual(check(body), [])
  })

  it('rejects an unticked README box', () => {
    const body = validBody.replace(
      '- [x] I updated the README',
      '- [ ] I updated the README',
    )
    assert.match(check(body)[0], /^Documentation: tick "I updated the README/)
  })

  it('rejects an app change with no feature doc and no reason', () => {
    const body = validBody.replace(
      '- [x] I added or updated the matching feature doc',
      '- [ ] I added or updated the matching feature doc',
    )
    const errors = check(body, ['apps/api/src/health.controller.ts'])
    assert.equal(errors.length, 1)
    assert.match(
      errors[0],
      /changes app code under apps\/\*\/src\/ but no feature doc/,
    )
  })

  it('accepts an app change with a reason for skipping the doc', () => {
    const body = validBody
      .replace(
        '- [x] I added or updated the matching feature doc',
        '- [ ] I added or updated the matching feature doc',
      )
      .replace(
        '- [ ] No feature doc change is needed. Reason:',
        '- [x] No feature doc change is needed. Reason: rename only, no behavior change.',
      )
    assert.deepEqual(check(body, ['apps/api/src/health.controller.ts']), [])
  })

  it('rejects a skipped doc with no reason', () => {
    const body = validBody
      .replace(
        '- [x] I added or updated the matching feature doc',
        '- [ ] I added or updated the matching feature doc',
      )
      .replace(
        '- [ ] No feature doc change is needed. Reason:',
        '- [x] No feature doc change is needed. Reason: <!-- why -->',
      )
    assert.deepEqual(check(body, ['apps/api/src/health.controller.ts']), [
      'Documentation: give a reason after "Reason:" for why no feature doc change is needed.',
    ])
  })

  it('rejects a ticked doc box when no feature doc changed', () => {
    const errors = check(validBody, ['apps/web/src/routes/index.tsx'])
    assert.equal(errors.length, 2)
    assert.match(errors[0], /feature doc box is ticked, but no file/)
  })

  it('does not count the index or template as a feature doc', () => {
    const errors = check(validBody, [
      'apps/web/src/routes/index.tsx',
      'docs/features/README.md',
      'docs/features/_template.md',
    ])
    assert.equal(errors.length, 2)
  })

  it('ignores the generated route tree', () => {
    const body = validBody.replace(
      '- [x] I added or updated the matching feature doc',
      '- [ ] I added or updated the matching feature doc',
    )
    assert.deepEqual(check(body, ['apps/web/src/routeTree.gen.ts']), [])
  })

  it('needs no feature doc when only tooling changed', () => {
    const body = validBody.replace(
      '- [x] I added or updated the matching feature doc',
      '- [ ] I added or updated the matching feature doc',
    )
    assert.deepEqual(
      check(body, ['.github/workflows/ci.yml', 'package.json']),
      [],
    )
  })
})
