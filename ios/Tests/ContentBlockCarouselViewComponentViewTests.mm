#import <XCTest/XCTest.h>
#import <objc/runtime.h>

#import <React/RCTViewComponentView.h>
#import <react/renderer/components/ExponeaSpec/Props.h>

using namespace facebook::react;

// Applies props to the Fabric component view as React Native does on mount, update and
// recycling, and records each scrollDelay the view hands to the Swift proxy that owns the
// native carousel. NSNull stands for nil, which makes the proxy use the native default.
@interface ContentBlockCarouselViewComponentViewTests : XCTestCase
@end

@implementation ContentBlockCarouselViewComponentViewTests {
    RCTViewComponentView *_componentView;
    Props::Shared _mountedProps;
    NSMutableArray *_forwardedScrollDelays;
    Method _setScrollDelay;
    IMP _originalSetScrollDelay;
}

- (void)setUp
{
    [super setUp];
    self.continueAfterFailure = NO;

    Class proxyClass = NSClassFromString(@"CarouselInAppContentBlockViewProxy");
    _setScrollDelay = class_getInstanceMethod(proxyClass, NSSelectorFromString(@"setScrollDelay:"));
    XCTAssertTrue(_setScrollDelay != NULL, @"The carousel proxy has no setScrollDelay:");

    NSMutableArray *forwardedScrollDelays = [NSMutableArray new];
    _forwardedScrollDelays = forwardedScrollDelays;
    _originalSetScrollDelay = method_setImplementation(
        _setScrollDelay, imp_implementationWithBlock(^(id proxy, NSNumber *delay) {
            [forwardedScrollDelays addObject:delay ?: [NSNull null]];
        }));

    Class componentViewClass = NSClassFromString(@"ContentBlockCarouselViewComponentView");
    XCTAssertNotNil(componentViewClass, @"The Fabric component view of the carousel is not linked");
    _componentView = [[componentViewClass alloc] initWithFrame:CGRectZero];
    _mountedProps = nullptr;
}

- (void)tearDown
{
    if (_setScrollDelay != NULL && _originalSetScrollDelay != NULL) {
        imp_removeBlock(method_setImplementation(_setScrollDelay, _originalSetScrollDelay));
    }
    _componentView = nil;
    [super tearDown];
}

// A nil delay stands for a prop JS did not set. React Native then keeps the default
// declared in the component spec, also when the prop is removed in an update.
- (void)applyScrollDelay:(NSNumber *)delay
{
    auto props = std::make_shared<ContentBlockCarouselViewProps>();
    if (delay != nil) {
        props->scrollDelay = delay.intValue;
    }
    [_componentView updateProps:props oldProps:_mountedProps];
    _mountedProps = props;
}

- (void)recycle
{
    [_componentView prepareForRecycle];
    _mountedProps = nullptr;
}

- (void)testUnsetScrollDelayKeepsTheNativeDefault
{
    [self applyScrollDelay:nil];

    XCTAssertEqualObjects(_forwardedScrollDelays, @[]);
}

- (void)testScrollDelayZeroReachesTheProxy
{
    [self applyScrollDelay:@0];

    XCTAssertEqualObjects(_forwardedScrollDelays, @[ @0 ]);
}

- (void)testPositiveScrollDelayReachesTheProxy
{
    [self applyScrollDelay:@5];

    XCTAssertEqualObjects(_forwardedScrollDelays, @[ @5 ]);
}

- (void)testRemovingScrollDelayRestoresTheNativeDefault
{
    [self applyScrollDelay:@5];

    [self applyScrollDelay:nil];

    XCTAssertEqualObjects(_forwardedScrollDelays, (@[ @5, [NSNull null] ]));
}

- (void)testChangingScrollDelayToZeroReachesTheProxy
{
    [self applyScrollDelay:@5];

    [self applyScrollDelay:@0];

    XCTAssertEqualObjects(_forwardedScrollDelays, (@[ @5, @0 ]));
}

// The recycled view starts from the spec defaults again, so the next mount is compared
// with "not set" and not with the delay of the previous mount.
- (void)testRecycledViewForwardsScrollDelayZeroAgain
{
    [self applyScrollDelay:@0];
    [self recycle];

    [self applyScrollDelay:@0];

    XCTAssertEqualObjects(_forwardedScrollDelays, (@[ @0, @0 ]));
}

// The proxy drops its delay in resetForRecycle, so nothing has to be forwarded for a mount
// that leaves the prop out.
- (void)testRecycledViewForwardsNothingWhenScrollDelayIsUnset
{
    [self applyScrollDelay:@5];
    [self recycle];

    [self applyScrollDelay:nil];

    XCTAssertEqualObjects(_forwardedScrollDelays, @[ @5 ]);
}

@end
