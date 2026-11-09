# Pictures in docs

On 2026-11-09 the repo dropped 3,670 old screenshots (387 MB) from `docs/ui/` and `docs/ui-review/`. No doc, test, script or source file named any of them. Every picture a doc shows or names is still here.

The dropped pictures are still in git history. To get one back, or a whole folder:

```
git checkout 786ef765 -- docs/ui/build-v3/typical-gen/review
```

`786ef765` is the last commit that holds all of them.

## Keep the repo light

- A walk or look script may write its screenshots under `docs/ui/`, but commit only the ones a doc shows. Leave the rest out of the commit.
- A one-off look script (one bug hunt, one audit round) belongs in the pull request that needs it only while a doc, a test or a note names it. Delete it when nothing does.
