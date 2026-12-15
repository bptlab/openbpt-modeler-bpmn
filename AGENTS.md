# AGENTS.md

**Read and apply our central [`AGENTS.md`](https://raw.githubusercontent.com/bpmn-io/.github/refs/heads/main/AGENTS.md) file before proceeding.** Treat the central file's contents as if they were written directly in this file.

Instructions below (if any) extend those guidelines and take precedence if there is any conflict.

---

## OpenBPT fork

This repository is `@bptlab/openbpt-modeler-bpmn`, a fork of [bpmn-js](https://github.com/bpmn-io/bpmn-js) with a small set of extensions for the OpenBPT project. The last upstream sync was **bpmn-js v18.33.1**. README.md, CHANGELOG.md, `.github/CONTRIBUTING.md` and `docs/` are still upstream content.

### Where this fork differs from the central guidelines

- **Role.** Maintain the *fork*. Keep OpenBPT changes small and localized so upstream releases keep merging cleanly. If a defect is in upstream bpmn-js code, prefer to report or fix it upstream over patching it here, and say so when you find one.
- **Commits.** OpenBPT commits use [gitmoji](https://gitmoji.dev) prefixes, for example `✨ Enable data association labels` or `🐛 Add data association names to moddle`. Upstream commits that arrive through a sync keep their Conventional Commits messages.
- **Pull requests and issues** go to `bptlab/openbpt-modeler-bpmn`, never to `bpmn-io/bpmn-js`. The `bpmn-io-create-pr`, `bpmn-io-create-issue` and `bpmn-io-housekeeping` skills do not apply here.
- **Releases** are manual: `npm version <patch|minor|major>`, then `git push --follow-tags` and `npm publish`. `npm version` bumps `package.json` and `package-lock.json`, commits as `🔖 Release x.y.z`, tags the commit, then builds and tests the distro. `prepublishOnly` generates the types. The fork has its own version line (1.x), independent of the bpmn-js version. There is no release-please workflow.
- **Release tags** are `openbpt-vX.Y.Z`, set in `.npmrc`. Plain `vX.Y.Z` tags in this repository are upstream bpmn-js releases (v0.x to v18.x) inherited from the fork's history. The fork's 1.x versions would collide with them, so never create or rely on `v*` tags for fork releases.
- **CI** is a single job, `.github/workflows/CI.yml`: `npm run all` on Ubuntu with ChromeHeadless. It runs for pushes to `main` and for pull requests. Upstream's other automation was removed: Codecov, the extra browser and OS runs, CodeQL, the `develop` branch workflows, post-release updates of bpmn-io sites (`tasks/stages`), merge-me and Renovate. Don't re-add any of it during a sync.

### The OpenBPT delta

To see everything the fork changes, run `git diff $(git merge-base HEAD upstream/main) HEAD -- lib test`. This needs the `upstream` remote (see [Syncing with upstream](#syncing-with-upstream)). Currently:

- `lib/moddle/openbpt.js`: moddle extension (prefix `openbpt`, URI `https://github.com/bptlab/openbpt-modeler-bpmn/schema`) that adds a `name` attribute to `bpmn:DataAssociation`. It is serialized as `openbpt:name` and read as `businessObject.name`. `BaseViewer#_createModdle` always registers it, before any user-supplied `moddleExtensions`.
- `lib/util/LabelUtil.js`: `bpmn:DataAssociation` counts as having an external, editable `name` label (`isLabelExternal`, `getLabelAttr`). Label import, label behaviors, label links, `BpmnUpdater` and label editing all depend on these two functions.
- `lib/features/context-pad/ContextPadProvider.js`: activities that are not compensation activities get an `append.data-object-reference` context pad entry.
- `test/spec/openbpt/`: regression tests for all of the above. Keep fork tests in this folder, not in upstream spec files, so syncs don't conflict.

### Commands

```sh
npm test                # Karma + Mocha, single run in ChromeHeadless (uses the locally installed Chrome)
npm run dev             # all tests in watch mode
npm start               # watch mode plus a debug browser with one interactive Modeler test
npm run lint            # eslint
npm run lint:theme      # validates assets/bpmn-js.css against @bpmn-io/theme
npm run generate-types  # bio-dts generates lib/**/*.d.ts from JSDoc, then tsc checks the *.spec.ts type tests
npm run distro          # UMD bundles into dist/ (viewer, navigated-viewer, modeler)
npm run all             # all of the above plus test:distro, the same as CI
```

- **Single test.** Karma bundles every `test/**/(spec|integration)/**/*Spec.js` through `test/testBundle.js`, so there is no file filter. Temporarily use `describe.only` / `it.only` and run `npm test`. Remove it before committing.
- **Browsers.** Set `TEST_BROWSERS`, comma-separated, any of `ChromeHeadless`, `Chrome`, `Firefox`, `Safari`. In PowerShell use `$env:TEST_BROWSERS='Firefox'; npm test`. Chrome must be installed locally, or point `CHROME_BIN` at a Chrome binary.
- **Coverage.** Set `COVERAGE=1`. This switches to `test/coverageBundle.js` with istanbul instrumentation of `lib/**`.
- Generated `lib/**/*.d.ts` and `dist/` are gitignored.

### Architecture

The library is built on **diagram-js**, a dependency-injection diagram toolkit, and **bpmn-moddle**, which reads and writes BPMN XML. Nearly everything is a DI module: an `index.js` exporting `{ __init__, __depends__, serviceName: ['type', Ctor] }`, where constructors declare `Ctor.$inject = [...]`. Many services in `lib/` extend or override a diagram-js service with the same name, such as `elementFactory`, `layouter`, `contextPadProvider` or `rules`.

- **Editor hierarchy** (`lib/*.js`). `BaseViewer` owns the moddle, XML import/export and the diagram-js `Diagram`. `Viewer`, `NavigatedViewer` and `Modeler` differ only in the module lists they compose through `prototype._modules`. Users extend the editor through `additionalModules` and `moddleExtensions`.
- **Two parallel models.** Each diagram element (shape, connection, label) has a `businessObject`, the semantic moddle element, and a `di`, the BPMNDI shape or edge. Keeping them in sync is the core concern:
  - `lib/import`: `BpmnTreeWalker` walks the definitions, and `BpmnImporter` creates shapes, connections and external labels.
  - `lib/features/modeling`: every change goes through `modeling.*` → `commandStack` handlers (BPMN-specific ones are in `cmd/`), so all changes are undoable.
  - `modeling/behavior/`: `CommandInterceptor` subclasses that hook `preExecute` / `postExecute` to apply BPMN semantics. New modeling semantics usually belong here.
  - `BpmnUpdater` writes diagram changes (parents, bounds, waypoints, source and target) back into `businessObject` and `di`.
  - `features/rules/BpmnRules` decides which create, connect, move and attach operations are allowed.
- **Rendering.** `lib/draw/BpmnRenderer` draws SVG per BPMN type, with icon paths in `PathMap` and label layout in `TextRenderer`.
- **Shared helpers.** `lib/util/ModelUtil.js` (`is`, `getBusinessObject`, `getDi`), `DiUtil.js` and `LabelUtil.js`.

### Tests

- Specs in `test/spec/**` mirror `lib/`. Fixtures are `.bpmn` files next to the spec or in `test/fixtures`. They are imported as raw strings through webpack.
- Specs import root-relative paths such as `'test/TestHelper'` and `'lib/features/...'`. `expect` and `sinon` are **not** globals: import them with `import { expect } from 'chai'` and `import sinon from 'sinon'`. Chai plugins and custom matchers (for example `to.have.bounds`) are registered in `test/globals.js`.
- The typical pattern is `beforeEach(bootstrapModeler(diagramXML, { modules: [...] }))` followed by `it('...', inject(function(modeling, elementRegistry) { ... }))`. Leave two empty lines before `describe`, `it` and setup blocks at the same indentation level.
- `lib/**/*.spec.ts` / `*.test.ts` are TypeScript **type** tests, checked by `npm run generate-types` against the `.d.ts` files generated from JSDoc.
- `test/helper`, `test/util` and `test/matchers` are published for downstream extensions. Treat them as public API.

### Syncing with upstream

Merge upstream release tags. Never rebase: `main` is published.

```sh
git remote add upstream https://github.com/bpmn-io/bpmn-js.git   # once
git config remote.upstream.tagOpt --no-tags                      # keep upstream tags out of the fork
git remote set-url --push upstream DISABLED                      # never push upstream
git fetch upstream
git fetch upstream refs/tags/vX.Y.Z                              # target release → FETCH_HEAD
git switch -c chore/sync-upstream-vX.Y.Z
git merge --no-ff --no-commit FETCH_HEAD
```

Expected conflicts and how to resolve them:

- **`package.json`.** Take upstream's version, then restore the fork's `name`, `version`, `description`, `publishConfig`, `repository`, `author` and `contributors`.
- **`package-lock.json`.** Take upstream's, then change only the two root `name` / `version` entries. Don't regenerate it with an older npm, which drops `libc` metadata that CI needs.
- **`lib/BaseViewer.js`.** Keep the `OpenBPTModdle` import and its registration in `_createModdle`.
- **`.github/workflows/CI.yml`.** Keep the fork's single-job version. Take over only useful action version bumps.
- **Modify/delete conflicts on files the fork removed.** Upstream keeps editing them, often just to bump action versions. Delete them again with `git rm`. The files are `.github/workflows/{CODE_SCANNING,COMMENT_TARGETS_MAIN,MERGE_MAIN_TO_DEVELOP,POST_RELEASE,RELEASE}.yml`, `.github/merge-me.yml`, `.release-please-manifest.json`, `renovate.json` and `tasks/stages/*`.

Then run `npm install` and `npm run all`. Also check `git diff --cached ORIG_HEAD --name-status -- .github tasks renovate.json` for anything upstream *added*, such as new workflows. Remove it unless the fork needs it.
