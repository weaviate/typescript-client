### Thanks for looking into contributing to Weaviate TypeScript client!
Contributing works pretty easy. You can do a pull request or you can commit if you are part of a Weaviate team.

### Code of Conduct
Please note that this project is released with a Contributor Code of Conduct. By participating in this project you agree to abide by its terms. 
[![Contributor Covenant](https://img.shields.io/badge/Contributor%20Covenant-v2.0%20adopted-ff69b4.svg)](CODE_OF_CONDUCT.md)


### How we use Gitflow
How we use [Gitflow](https://www.atlassian.com/git/tutorials/comparing-workflows/gitflow-workflow) and how you can contribute following a few steps.

- The main branch is what is released and developed currently.
- You can create a feature-branch that is named: feature/YOUR-FEATURE-NAME.
- Your feature branch always has the main branch as a starting point.
- When you are done with your feature you should create a pull request into the main branch.
- The main branch is protected.

### Tagging your commit

Always add a reference to your issue to your git commit.

For example: `gh-100: This is the commit message`

AKA: smart commits

### Pull Request

If you create a pull request without smart commits, the pull request will be [squashed into](https://blog.github.com/2016-04-01-squash-your-commits/) one git commit.

### Releasing

Releases of the `@weaviate/*` packages go through a pull request, like any other change to main.

1. Run `tools/prepare_release.sh VERSION` from a clean working tree. It bumps the package versions on a `chore/release-vVERSION` branch, pushes it and opens a PR to main.
2. Get the PR approved and merge it.
3. Run `tools/tag_release.sh VERSION`. It tags the merged commit on main. Push the tag with the command it prints.

The tag starts the release workflow. Approve the run in the `npm` environment to publish.

### Contributor License Agreement

Contributions to Weaviate TypeScript client must be accompanied by a Contributor License Agreement. You (or your employer) retain the copyright to your contribution; this simply gives us permission to use and redistribute your contributions as part of Weaviate TypeScript client. Go to [this page](https://www.semi.technology/playbooks/misc/contributor-license-agreement.html) to read the current agreement.

The process works as follows:

- You contribute by opening a [pull request](#pull-request).
- If your account has no CLA, a DocuSign link will be added as a comment to the pull request.
