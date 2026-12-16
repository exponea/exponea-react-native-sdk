import XCTest

@testable import react_native_exponea_sdk

final class CarouselInAppContentBlockViewProxyTests: XCTestCase {

    private final class RecordingEmitter: NSObject, CarouselContentBlockEventEmitter {
        var heights: [Double] = []
        func emitDimensChanged(width: Double, height: Double) { heights.append(height) }
        func emitContentBlockEvent(data: NSDictionary) {}
        func emitDataRequest(data: NSDictionary) {}
    }

    private var proxy: CarouselInAppContentBlockViewProxy!
    private var emitter: RecordingEmitter!

    override func setUp() {
        super.setUp()
        proxy = CarouselInAppContentBlockViewProxy()
        emitter = RecordingEmitter()
        proxy.eventEmitter = emitter
    }

    // The native carousel reports the height for every page it shows. Repeating the same
    // height must not reach JS, otherwise every rotation commits a new React Native layout.
    func testHeightIsEmittedOnlyWhenItChanges() {
        proxy.onHeightUpdate(placeholderId: "carousel", height: 180)
        proxy.onHeightUpdate(placeholderId: "carousel", height: 180)
        proxy.onHeightUpdate(placeholderId: "carousel", height: 180.4)
        proxy.onHeightUpdate(placeholderId: "carousel", height: 240)
        proxy.onHeightUpdate(placeholderId: "carousel", height: 240)
        proxy.onHeightUpdate(placeholderId: "carousel", height: 180)

        XCTAssertEqual(emitter.heights, [180, 240, 180])
    }

    func testRecycledViewEmitsTheSameHeightAgain() {
        proxy.onHeightUpdate(placeholderId: "carousel", height: 180)
        proxy.resetForRecycle()
        proxy.onHeightUpdate(placeholderId: "carousel", height: 180)

        XCTAssertEqual(emitter.heights, [180, 180])
    }
}
