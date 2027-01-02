#!/usr/bin/env bash
set -euo pipefail
[[ "$GITHUB_REPOSITORY" == digient-work/digient && "$GITHUB_REF" == refs/heads/main ]]
version=${DIGIENT_WEB_VERSION:?}
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
tag="web-v$version"
changes="docs/releases/$tag.md"
grep -qx '## 变更说明' "$changes"
names=(web runtime admin gateway)
registry=ghcr.io/digient-work
base=orgs/digient-work/packages/container
[[ $(gh api "repos/$GITHUB_REPOSITORY/branches/main" --jq .commit.sha) == "$GITHUB_SHA" ]]
tags=$(gh api "repos/$GITHUB_REPOSITORY/git/matching-refs/tags/$tag")
jq -e --arg ref "refs/tags/$tag" 'all(.[]; .ref != $ref)' <<< "$tags" >/dev/null

# Fail closed on API errors other than a package that does not exist yet.
declare -A existing=()
for name in "${names[@]}"; do
  path="$base/digient-$name"
  if package=$(gh api "$path"); then
    jq -e '.visibility == "public" and .repository.full_name == "digient-work/digient"' <<< "$package"
    versions=$(gh api --paginate "$path/versions?per_page=100" --slurp)
    existing[$name]=$(jq -r --arg v "$version" '.[][] | select(.metadata.container.tags | index($v)) | .name' <<< "$versions")
  else
    jq -e '.status == "404" or .status == 404' <<< "$package"
  fi
done

export DOCKER_CONFIG
DOCKER_CONFIG=$(mktemp -d)
trap 'docker logout ghcr.io >/dev/null' EXIT
echo "$GH_TOKEN" | docker login ghcr.io --username "$GITHUB_ACTOR" --password-stdin
notes="$RUNNER_TEMP/web-release.md"
cat "$changes" > "$notes"
cat >> "$notes" <<EOF

单实例使用 web，多租户部署使用同版本的 runtime、admin 和 gateway。下列公开镜像可匿名拉取，无需登录 GHCR。

[直接使用 GHCR 镜像部署](https://github.com/$GITHUB_REPOSITORY/blob/$tag/docs/ghcr-deployment.zh-CN.md) · [部署、升级与回滚](https://github.com/$GITHUB_REPOSITORY/blob/$tag/docs/web-release.zh-CN.md)

| 镜像 | SHA-256 |
| --- | --- |
EOF
for name in "${names[@]}"; do
  image="$registry/digient-$name"
  if [[ -n ${existing[$name]:-} ]]; then
    # A partial run can resume at the same commit without replacing fixed tags.
    docker pull "$image:$version"
    [[ $(docker inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$image:$version") == "$GITHUB_SHA" ]]
    digest=${existing[$name]#sha256:}
  else
    docker tag "digient-$name" "$image:$version"
    docker push "$image:$version" | tee "$RUNNER_TEMP/$name.push"
    digest=$(sed -n 's/.*digest: sha256:\([0-9a-f]*\).*/\1/p' "$RUNNER_TEMP/$name.push")
  fi
  gh api "$base/digient-$name" --jq .visibility | grep -x public
  [[ "$digest" =~ ^[0-9a-f]{64}$ ]]
  echo "| $image:$version | $digest |" >> "$notes"
done
# Do not advance any floating tags until all four fixed versions exist.
for name in "${names[@]}"; do
  image="$registry/digient-$name"
  docker tag "$image:$version" "$image:latest"
  docker push "$image:latest"
done
gh release create "$tag" --target "$GITHUB_SHA" --latest=false --title "Digient Web $version" --notes-file "$notes"
