import ObjectiveC
import XCTest

@testable import react_native_exponea_sdk

final class AppInboxButtonComponentViewTests: XCTestCase {

    // React Native reads `+shouldBeRecycled` once, when it registers the component, and reuses
    // unmounted views unless it returns `false`. A reused view keeps the button that the native
    // SDK hid in `stopIntegration()`, so the button would stay hidden after the next mount.
    func testComponentViewOptsOutOfRecycling() throws {
        let componentView: AnyClass = try XCTUnwrap(
            NSClassFromString("AppInboxButtonComponentView"),
            "The Fabric component view of the App Inbox button is not linked"
        )
        let selector = NSSelectorFromString("shouldBeRecycled")
        let method = try XCTUnwrap(
            class_getClassMethod(componentView, selector),
            "Without +shouldBeRecycled React Native recycles the view"
        )
        typealias ShouldBeRecycled = @convention(c) (AnyClass, Selector) -> ObjCBool
        let shouldBeRecycled = unsafeBitCast(method_getImplementation(method), to: ShouldBeRecycled.self)

        XCTAssertFalse(shouldBeRecycled(componentView, selector).boolValue)
    }
}
