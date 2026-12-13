# Portfolio deployment

After each completed change to this site, publish the tested version to the existing GitHub Pages site unless the user asks to keep that change local.

1. Check that `origin` points to `homp666/homp666.github.io` and fetch its `main` branch. Preserve changes already on GitHub.
2. Test the changed screens locally. Commit only the files needed for the change. Keep unrelated local files and unused assets out of the public repository.
3. Push the commit to `origin/main` without force. GitHub Pages serves the repository root on that branch.
4. Verify that the deployment corresponds to the pushed commit and check the changed content at https://homp666.github.io/. Report the live link and any verification failures.
