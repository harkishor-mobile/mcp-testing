# GitHub MCP Workflow Guide

A practical reference for using the **GitHub Model Context Protocol (MCP)** server inside **Antigravity**, alongside standard local **Git** commands.

---

## Table of Contents

1. [What Is GitHub MCP?](#what-is-github-mcp)
2. [How Antigravity Connects to GitHub Through MCP](#how-antigravity-connects-to-github-through-mcp)
3. [Creating Repositories](#creating-repositories)
4. [Creating Branches](#creating-branches)
5. [Creating and Updating Files](#creating-and-updating-files)
6. [Committing and Pushing Changes](#committing-and-pushing-changes)
7. [Pulling Changes](#pulling-changes)
8. [Creating and Merging Pull Requests](#creating-and-merging-pull-requests)
9. [Git vs. GitHub MCP](#git-vs-github-mcp)
10. [Our GitHub MCP Testing Progress](#our-github-mcp-testing-progress)

---

## What Is GitHub MCP?

**Model Context Protocol (MCP)** is an open standard that lets AI assistants discover and invoke external tools in a structured, permissioned way.

The **GitHub MCP server** exposes GitHub platform capabilities as callable tools—such as inspecting your authenticated profile, creating repositories, managing branches, reading and editing remote files, creating and reviewing pull requests, managing issues, and searching code—so an assistant can interact directly with GitHub without relying on ad-hoc scraping or manual browser steps.

Common GitHub MCP tools include:

| Category | Example Tools |
| --- | --- |
| Account & Discovery | `get_me`, `search_repositories`, `search_code` |
| Repositories & Branches | `create_repository`, `list_branches`, `create_branch` |
| Files & Commits | `get_file_contents`, `create_or_update_file`, `push_files`, `list_commits`, `get_commit` |
| Pull Requests | `list_pull_requests`, `create_pull_request`, `pull_request_read`, `pull_request_review_write`, `merge_pull_request` |
| Issues | `list_issues`, `issue_read`, `issue_write`, `add_issue_comment` |

---

## How Antigravity Connects to GitHub Through MCP

Antigravity connects to external MCP servers configured in the user's MCP configuration file (typically `~/.gemini/config/mcp_config.json`). When the GitHub MCP server is enabled:

1. **Configuration & Startup** — Antigravity loads the `github` server entry from `mcp_config.json` and connects to it over the configured transport (for example, stdio or HTTP).
2. **Authentication** — The MCP server authenticates against the GitHub API using credentials supplied securely through your environment or configuration. Never hardcode or commit personal access tokens, passwords, or secrets into repository files.
3. **Tool Discovery** — Antigravity exposes the server's tool definitions (schemas and descriptions) so the assistant knows each tool's required and optional parameters.
4. **Tool Execution** — When you ask for a GitHub action, Antigravity invokes the appropriate tool (such as `get_me` or `create_repository`) and returns the structured JSON response.

> **Security Tip:** Keep credentials out of Git repositories, Markdown documentation, and chat logs. Use environment variables or secure secret storage, and grant tokens only the minimum scopes needed (least privilege).

### Verifying the Authenticated Account

A good first step in any GitHub MCP session is confirming which account is authenticated using `get_me`:

- **MCP tool:** `get_me` (no required arguments)
- **What it returns:** Account login, user ID, profile URL, and basic account metadata.

---

## Creating Repositories

### Via GitHub MCP

Use `create_repository` with the desired metadata:

```json
{
  "name": "mcp-testing",
  "description": "Testing GitHub MCP integration",
  "private": false,
  "autoInit": true
}
```

- `name` *(required)*: Repository name.
- `description` *(optional)*: Short summary of the project.
- `private` *(optional)*: Defaults to `true` when omitted—explicitly set `false` for a public repository.
- `autoInit` *(optional)*: Set `true` to initialize the repository with a `README.md` on the default branch.
- `organization` *(optional)*: Omit to create under your personal account.

### Connecting a Local Folder to the New Repository

If your local workspace is not yet a Git repository:

```bash
# Confirm you are not already inside a Git repository
git rev-parse --show-toplevel

# Initialize Git with main as the default branch
git init -b main

# Connect the remote repository
git remote add origin https://github.com/<owner>/<repo>
git remote -v

# Fetch remote commits and track origin/main
git fetch origin
git checkout -B main --track origin/main
```

> **Note:** Before running `git checkout -B main --track origin/main`, verify that none of your existing local untracked files share the same filename as files on `origin/main` (such as `README.md`) to avoid overwriting local content.

---

## Creating Branches

### Via GitHub MCP

Use `create_branch` to create a new branch directly on GitHub:

```json
{
  "owner": "harkishor-mobile",
  "repo": "mcp-testing",
  "branch": "docs/update-workflow",
  "from_branch": "main"
}
```

Use `list_branches` to confirm the available branches on the remote repository.

### Via Local Git

```bash
# Create and switch to a new branch from main
git checkout -b docs/update-workflow

# Or using git switch (modern syntax)
git switch -c docs/update-workflow

# Verify branches
git branch -a
```

---

## Creating and Updating Files

### Via GitHub MCP

- **Read a file or directory:** `get_file_contents` (pass `owner`, `repo`, `path`, and optional `ref`).
- **Create or update a single file:** `create_or_update_file` (commits directly to the target branch on GitHub).
  - Creating a new file requires `owner`, `repo`, `path`, `content`, `message`, and `branch`.
  - Updating an existing file also requires the file's current `sha` from `get_file_contents`.
- **Commit multiple files together:** `push_files` accepts an array of file paths and contents and records them in a single commit on GitHub.

### Via Local Git

Create or edit files locally with your editor or assistant, then inspect changes before staging:

```bash
# Review modified and untracked files
git status

# Review line-by-line changes
git diff
```

---

## Committing and Pushing Changes

When working locally, Git separates saving a snapshot (**commit**) from publishing it to GitHub (**push**).

```bash
# Stage specific files (preferred over git add . when you want strict control)
git add GITHUB_MCP_WORKFLOW.md

# Verify what is staged
git status

# Commit staged changes with a clear message
git commit -m "Add GitHub MCP workflow documentation"

# Push the current branch to origin
git push origin main

# For a new feature branch, set upstream tracking on first push
git push -u origin docs/update-workflow
```

> **Note:** With GitHub MCP tools like `create_or_update_file` and `push_files`, each call creates a commit directly on the remote repository—no separate `git push` is required. Afterwards, run `git pull` locally to bring those commits into your workspace.

---

## Pulling Changes

Pulling synchronizes your local branch with commits made on GitHub (whether by teammates, pull request merges, or GitHub MCP file tools).

```bash
# Check for remote updates without modifying your local branch
git fetch origin
git status

# Fetch and integrate remote commits into the current tracking branch
git pull origin main

# Optional: inspect recent commits after pulling
git log --oneline -n 5
```

If you prefer linear history without extra merge commits when integrating remote updates:

```bash
git pull --rebase origin main
```

---

## Creating and Merging Pull Requests

### Recommended PR Workflow with GitHub MCP

1. **Ensure your branch is on GitHub** with the latest commits (pushed via Git or updated via MCP).
2. **Check for PR templates** using `get_file_contents` on `pull_request_template.md` or `.github/PULL_REQUEST_TEMPLATE/`.
3. **Create the pull request** with `create_pull_request`:

```json
{
  "owner": "harkishor-mobile",
  "repo": "mcp-testing",
  "title": "Add GitHub MCP workflow documentation",
  "head": "docs/update-workflow",
  "base": "main",
  "body": "Documents GitHub MCP setup, workflows, and testing progress."
}
```

4. **Review the pull request**:
   - Read details, diffs, and comments using `pull_request_read`.
   - For structured reviews with line-level comments, use `pull_request_review_write` (`create`) → `add_comment_to_pending_review` → `pull_request_review_write` (`submit_pending`).
5. **Merge the pull request** with `merge_pull_request` (choose `merge`, `squash`, or `rebase` according to repository conventions):

```json
{
  "owner": "harkishor-mobile",
  "repo": "mcp-testing",
  "pullNumber": 1,
  "merge_method": "squash"
}
```

### Syncing Locally After Merging

```bash
git switch main
git pull origin main

# Optional: delete the merged local feature branch
git branch -d docs/update-workflow
```

---

## Git vs. GitHub MCP

Local **Git** and **GitHub MCP** complement each other—neither replaces the other in a full development workflow.

| Aspect | Local Git | GitHub MCP |
| --- | --- | --- |
| **Where it runs** | On your local machine (working tree & `.git/`). | Against the remote GitHub API. |
| **Core purpose** | Version control: staging, branching, diffing, committing, merging, fetching, pushing. | Platform automation: repositories, PRs, issues, reviews, remote file reads/writes, search. |
| **Offline capability** | Yes, for commits, branches, logs, and diffs. | No, requires network access to GitHub. |
| **Local files** | Operates directly on workspace files (respecting `.gitignore` and staging). | Does not see or modify your local filesystem directly. |
| **Issues & Pull Requests** | Not built into Git itself. | First-class support for creating, reviewing, commenting, and merging. |
| **Best used for** | Editing code, running builds/tests, reviewing diffs, selective staging, pushing. | Creating repos, managing PRs/issues, inspecting remote repos, automating GitHub tasks. |

---

## Our GitHub MCP Testing Progress

Current status of our `mcp-testing` integration test (as of **2026-12-30**):

- [x] Authenticated GitHub account verified via MCP (`get_me`): **`harkishor-mobile`** (ID: `246430738`).
- [x] Created public remote repository via MCP (`create_repository`): **[harkishor-mobile/mcp-testing](https://github.com/harkishor-mobile/mcp-testing)** (ID: `1517728848`), initialized with `README.md`.
- [x] Confirmed local workspace `Learning` was not already inside a Git repository.
- [x] Initialized local Git repository with `main` as the default branch (`git init -b main`).
- [x] Connected remote `origin` to `https://github.com/harkishor-mobile/mcp-testing`.
- [x] Fetched `origin` and configured local `main` to track `origin/main` (at initial commit `7d3bfce`).
- [x] Verified remote repository contents and branch state via GitHub MCP (`list_branches`, `get_file_contents`).
- [x] Preserved existing local `MCPs` folder without modifying, staging, or deleting it.
- [x] Created `GITHUB_MCP_WORKFLOW.md` locally.
- [ ] **Next step (pending approval):** Review, stage, commit, and push `GITHUB_MCP_WORKFLOW.md` (and decide whether to track or ignore `MCPs`).
- [ ] **Future tests:** Create a feature branch, open a pull request, review it, and merge via GitHub MCP.
