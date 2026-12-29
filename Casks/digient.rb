cask "digient" do
  arch arm: "aarch64", intel: "x64"

  version "1.0.1"
  sha256 arm:   "e352202bd40404b57f8698d87ed97bef7fbd97feaf29d8532c5fe55f5245cb9b",
         intel: "73c457fb2d4223d7bd92b120a096bc1ffadf75706a2cc33bdc68b38e0864c996"

  url "https://github.com/digient-work/digient/releases/download/v#{version}/Digient.Desktop_#{version}_macOS_#{arch}.dmg"
  name "Digient Desktop"
  desc "Local AI agent desktop app built on pi"
  homepage "https://github.com/digient-work/digient"

  livecheck do
    url :url
    strategy :github_latest
  end

  # The current build leaves upgrades to Homebrew.
  # The app builds against macOS 11 (Tauri `minimumSystemVersion`), which is also
  # Homebrew's own floor, so a bare `depends_on :macos` is the whole requirement.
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
