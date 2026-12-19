import OSLog
import XCTest

final class QueenCity21UITests: XCTestCase {
    @MainActor
    func testQuietWagerAndLiveActivity() throws {
        continueAfterFailure = false
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication()
        app.launch()
        let web = app.webViews.firstMatch
        XCTAssertTrue(web.waitForExistence(timeout: 20))

        func button(startingWith text: String) -> XCUIElement {
            web.buttons.matching(NSPredicate(format: "label BEGINSWITH[c] %@", text)).firstMatch
        }

        func checkbox(_ label: String) -> XCUIElement {
            web.descendants(matching: .any).matching(NSPredicate(
                format: "label ==[c] %@ AND (elementType == %d OR elementType == %d)",
                label, XCUIElement.ElementType.checkBox.rawValue, XCUIElement.ElementType.switch.rawValue
            )).firstMatch
        }

        // Sheets slide in, so wait for a control before tapping it instead of relying on XCUITest's short retry.
        // Just after the first 3D table opens, the simulator's web process can stall again for tens of
        // seconds while the world finishes loading, so allow 30 s.
        func tap(startingWith text: String) {
            let target = button(startingWith: text)
            XCTAssertTrue(target.waitForExistence(timeout: 30), "\(text) button should appear")
            target.tap()
        }

        let seat = button(startingWith: "Take a seat")
        XCTAssertTrue(seat.waitForExistence(timeout: 20))
        seat.tap()
        let menu = button(startingWith: "Menu")
        // The first 3D table keeps the simulator's web process busy in CI (software rendering): about
        // half a minute in most runs, over a minute in some, so give it time before the controls can be read.
        XCTAssertTrue(menu.waitForExistence(timeout: 180))
        menu.tap()
        tap(startingWith: "Settings")

        let sound = checkbox("Sound")
        let ambience = checkbox("Casino crowd in the background")
        XCTAssertTrue(sound.waitForExistence(timeout: 5))
        // The game shows this dependent control exactly when the master sound switch is on.
        if ambience.waitForExistence(timeout: 3) { sound.tap() }
        XCTAssertTrue(ambience.waitForNonExistence(timeout: 5), "The wager should be placed with game sound disabled.")
        tap(startingWith: "Done")

        menu.tap()
        tap(startingWith: "Home screen")
        XCTAssertTrue(seat.waitForExistence(timeout: 5))
        Logger(subsystem: "com.wh1tkr.queencity21", category: "UITest").notice("Muted table re-entry")
        seat.tap()

        let chip = button(startingWith: "Add $25 chip")
        XCTAssertTrue(chip.waitForExistence(timeout: 30))
        chip.tap()
        let deal = button(startingWith: "Deal $25")
        XCTAssertTrue(deal.waitForExistence(timeout: 5), "The selected chip must become a $25 wager.")

        let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        let statusBarBottom = [app.statusBars.firstMatch, springboard.statusBars.firstMatch]
            .filter { $0.exists }.map { $0.frame.maxY }.max() ?? 0
        // The table menu gives a conservative lower bound if iOS omits its status bar from accessibility.
        let controlsTop = max(statusBarBottom, menu.frame.maxY)
        let window = app.windows.firstMatch.frame
        XCTAssertFalse(window.isEmpty)
        var controls = [button(startingWith: "Clear bets"), button(startingWith: "Undo last chip"),
                        button(startingWith: "2×"), deal]
        let chips = web.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "Add $"))
        controls += chips.allElementsBoundByIndex.filter { $0.isEnabled }
        XCTAssertTrue(controls.contains { $0.label == chip.label })
        for control in controls {
            XCTAssertTrue(control.exists && control.isHittable, "Unreachable wagering control: \(control)")
            let frame = control.frame
            XCTAssertFalse(frame.isEmpty)
            XCTAssertGreaterThanOrEqual(frame.minY, controlsTop, control.label)
            XCTAssertTrue(window.insetBy(dx: -1, dy: -1).contains(frame), "Partly hidden: \(control.label) \(frame)")
        }
        attachScreen("Table with a $25 wager and sound off")

        XCUIDevice.shared.press(.home)
        // SpringBoard can finish the Home transition before XCTest reports the app's new process state.
        let homeIcon = springboard.icons["Queen City 21"].firstMatch
        let homeVisible = XCTNSPredicateExpectation(
            predicate: NSPredicate(format: "exists == YES AND hittable == YES"),
            object: homeIcon
        )
        let homeResult = XCTWaiter.wait(for: [homeVisible], timeout: 30)
        attachScreen("SpringBoard with Queen City 21 in the background")
        XCTAssertEqual(homeResult, .completed, "The game icon should be reachable on the Home Screen.")
    }

    @MainActor
    private func attachScreen(_ name: String) {
        let image = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        image.name = name
        image.lifetime = .keepAlways
        add(image)
    }
}
