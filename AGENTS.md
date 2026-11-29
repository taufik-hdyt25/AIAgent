# TH Agent Working Rules

## Mandatory live delivery for project tasks

For every user task received through Telegram or directly in Pi that changes code, configuration, assets, dependencies, or deployment files inside `projects/`:

1. Work directly in the affected project and complete the requested change.
2. Run the project's relevant tests, lint, type checks, and build/compile checks.
3. Fix failures before reporting completion.
4. Commit the verified changes in the affected project repository.
5. Push the commit to its configured remote.
6. Rebuild the project when a build is required.
7. Deploy/restart the affected live service or application so the verified change is live.
8. Verify the live result after deployment.

Do not claim the task is complete until the relevant test/build, commit, push, deployment, and live verification statuses are known. If the task is only a question, explanation, inspection, or discussion and does not change project files, do not create an unnecessary commit, push, build, or deployment.

Never include unrelated working-tree changes in a commit. If unrelated changes are present, stage only files belonging to the current task and report any remaining changes.
