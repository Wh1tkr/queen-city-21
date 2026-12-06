# Queen City 21 for iPhone

The native app bundles the blackjack table, cards and sounds. It keeps its own bankroll, hand history and settings on the device. An existing Safari or Home Screen game keeps its own saved progress.

## Run in Simulator

Open `ios/QueenCity21.xcodeproj` in Xcode on a Mac. Select the **QueenCity21** scheme and an iPhone simulator running iOS 16.2 or later, then choose **Product → Run**. The repository's **iPhone simulator** check builds both targets, checks the packaged game and launches it to the **Take a seat** screen.

## Install on your iPhone

1. Sign in to your Apple Account in **Xcode → Settings → Apple Accounts**. Connect your iPhone to the Mac, trust the Mac when prompted and enable **Developer Mode** on the phone.
2. In the project's **Signing & Capabilities** settings, enable automatic signing and select your team for **QueenCity21** and **QueenCityActivity**. A Personal Team can install a development build on your own device. If Xcode asks for different bundle identifiers, choose a unique app identifier and append `.TableActivity` to that same identifier for the extension.
3. Select your connected iPhone as the **QueenCity21** run destination, then choose **Product → Run**. [Apple's device setup guide](https://developer.apple.com/documentation/xcode/running-your-app-on-simulated-or-physical-devices) · [Developer Mode](https://developer.apple.com/documentation/xcode/enabling-developer-mode-on-a-device)

## TestFlight

Use an Apple Developer Program team with access to the app's App Store Connect record. Set both targets to that team, register the matching bundle identifiers, and create the iOS app record with the main app identifier. Choose a device build destination, select **Product → Archive**, then use **Distribute App → App Store Connect** in Organizer. After Apple processes the build, add it to a TestFlight group. [Apple's TestFlight guide](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/)

## Live Activities

The installed app can show table updates on the Lock Screen and, on supported iPhones, in the Dynamic Island. Allow Live Activities for Queen City 21 if iOS asks. To check the presentation, start a hand and lock the phone or return to the Home Screen while it is your turn. [Apple's Live Activities guide](https://developer.apple.com/documentation/activitykit/displaying-live-data-with-live-activities)
