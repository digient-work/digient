cask "digient" do
  version "1.0.4"
  sha256 "c287d4b252cd499daee564889137ef1bbc70219eeeed35595be4a459c8c3dddc"

  url "https://github.com/digient-work/digient/releases/download/v#{version}/Digient.Desktop_#{version}_macOS_aarch64.dmg"
  name "Digient Desktop"
  desc "Local AI agent desktop app built on pi"
  homepage "https://github.com/digient-work/digient"

  livecheck do
    url :url
    strategy :github_latest
  end

  depends_on arch: :arm64
  depends_on :macos

  app "Digient Desktop.app"

  # Sessions, models and credentials live in ~/.pi and are shared with the pi
  # CLI, so they are deliberately not part of zap.
  zap trash: [
    "~/Library/Application Support/work.digient.digient-works",
    "~/Library/Caches/work.digient.digient-works",
    "~/Library/Preferences/work.digient.digient-works.plist",
    "~/Library/Saved Application State/work.digient.digient-works.savedState",
    "~/Library/WebKit/work.digient.digient-works",
  ]
end
