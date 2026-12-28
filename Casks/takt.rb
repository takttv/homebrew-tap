cask "takt" do
  version "0.2.103"
  sha256 "6b2ec02b7c884a27726069004633dd6254858bda45a80b1131c64428b2c4532b"

  url "https://github.com/ljiulong/takt-releases/releases/download/v#{version}/Takt-#{version}-mac-arm64.dmg",
      verified: "github.com/ljiulong/takt-releases/"
  name "Takt"
  name "醒木 · Takt"
  desc "Local-first infinite-canvas AI video, short drama, and motion comic studio"
  homepage "https://takttv.com/"

  livecheck do
    url "https://github.com/ljiulong/takt-releases"
    strategy :github_latest
  end

  auto_updates true
  depends_on arch: :arm64
  depends_on macos: ">= :monterey"

  app "Takt.app"

  zap trash: [
    "~/Library/Application Support/Takt",
    "~/Library/Caches/@taktdesktop-updater",
    "~/Library/Caches/com.takt.studio",
    "~/Library/Caches/com.takt.studio.ShipIt",
    "~/Library/Logs/Takt",
    "~/Library/Preferences/com.takt.studio.plist",
    "~/Library/Saved Application State/com.takt.studio.savedState",
  ]

  caveats <<~EOS
    醒木 · Takt macOS builds are currently unsigned.
    On first launch, if macOS Gatekeeper blocks the app or reports it as damaged:
      1. Open System Settings -> Privacy & Security and click "Open Anyway", or
      2. Run: xattr -cr /Applications/Takt.app

    Your projects and workspace data (~/TaktProjects and ~/.takt) are preserved on uninstall and zap.
  EOS
end
