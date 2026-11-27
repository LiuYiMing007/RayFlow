import XCTest

final class PocketTests: XCTestCase {
    func testBundledLibraryAndNavigation() {
        let app = XCUIApplication()
        app.launch()
        let search = app.webViews.textFields["搜索材料"]
        XCTAssertTrue(search.waitForExistence(timeout: 20), "Bundled JavaScript must load without a server")
        search.tap()
        search.typeText("SIO2")
        XCTAssertTrue(app.webViews.buttons.matching(NSPredicate(format: "label CONTAINS[c] 'SIO2'")).firstMatch.waitForExistence(timeout: 5))
        app.webViews.buttons.matching(NSPredicate(format: "label CONTAINS[c] 'SIO2'")).firstMatch.tap()
        XCTAssertTrue(app.webViews.staticTexts["光学常数查询"].waitForExistence(timeout: 5))
        app.webViews.buttons["膜系"].tap()
        XCTAssertTrue(app.webViews.staticTexts["我的膜系"].waitForExistence(timeout: 5))
        app.webViews.buttons["设置"].tap()
        XCTAssertTrue(app.webViews.staticTexts["全部材料与界面已随 App 安装，可直接离线使用"].waitForExistence(timeout: 5))
        let screenshot = XCTAttachment(screenshot: app.screenshot())
        screenshot.name = "settings-offline"
        screenshot.lifetime = .keepAlways
        add(screenshot)
    }

    func testLocalProjectPersistenceAndSystemShare() {
        let app = XCUIApplication()
        app.launch()
        XCTAssertTrue(app.webViews.buttons["膜系"].waitForExistence(timeout: 20))
        app.webViews.buttons["膜系"].tap()
        if app.webViews.buttons["打开示例膜系"].exists {
            app.webViews.buttons["打开示例膜系"].tap()
        } else {
            app.webViews.buttons.matching(NSPredicate(format: "label CONTAINS '示例 · 单层减反膜'")).firstMatch.tap()
        }
        XCTAssertTrue(app.webViews.buttons["分享项目副本"].waitForExistence(timeout: 5), "Native project save must succeed")
        app.webViews.buttons["分享项目副本"].tap()
        XCTAssertTrue(app.otherElements["ActivityListView"].waitForExistence(timeout: 5), "Export must present the system share sheet")
        let screenshot = XCTAttachment(screenshot: app.screenshot())
        screenshot.name = "native-project-share"
        screenshot.lifetime = .keepAlways
        add(screenshot)
    }

    func testReopenSavedProjectAfterColdLaunch() {
        let app = XCUIApplication()
        app.launch()
        XCTAssertTrue(app.webViews.buttons["膜系"].waitForExistence(timeout: 20))
        app.webViews.buttons["膜系"].tap()
        if app.webViews.buttons["打开示例膜系"].exists {
            app.webViews.buttons["打开示例膜系"].tap()
        }
        app.terminate()
        app.launch()
        XCTAssertTrue(app.webViews.buttons["膜系"].waitForExistence(timeout: 20))
        app.webViews.buttons["膜系"].tap()
        let project = app.webViews.buttons.matching(NSPredicate(format: "label CONTAINS '示例 · 单层减反膜'")).firstMatch
        XCTAssertTrue(project.waitForExistence(timeout: 5), "The saved sample must survive a new app process")
        project.tap()
        XCTAssertTrue(app.webViews.staticTexts["膜层结构"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.webViews.staticTexts["99.6377"].exists)
        let screenshot = XCTAttachment(screenshot: app.screenshot())
        screenshot.name = "saved-project"
        screenshot.lifetime = .keepAlways
        add(screenshot)
    }
}
