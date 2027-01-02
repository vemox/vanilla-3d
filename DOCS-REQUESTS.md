# Requests to the library

## README.md, first paragraph

It points to `docs/STATUS.md`, which is not in the repository. It also says only the first nine plots have demos, while `demos/` now has ten pages. Please update both statements.

## Options that some plots accept but ignore

Every figure type takes `labels`, `domain` and `play` from `FigureOptions`. On plots with `equal: true` there are no axes, so `labels` and `domain` change nothing, and `play` does nothing on a plot that is not animated. The site leaves them out on those pages. Narrowing the types would make the two agree.
