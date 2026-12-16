import XCTest
import ExponeaSDK
import react_native_exponea_sdk

final class ConfigurationParserTests: XCTestCase {
    func testParseConfigurationDisablesAutomaticPushNotificationTrackingForProjectConfig() throws {
        let configMap: NSDictionary = [
            "integrationConfig": [
                "projectToken": "mock-project-token",
                "authorizationToken": "mock-authorization-token"
            ]
        ]

        let configuration = try ConfigurationParser(configMap).parseConfiguration()

        XCTAssertFalse(configuration.automaticPushNotificationTracking)
    }

    func testParseConfigurationDisablesAutomaticPushNotificationTrackingForStreamConfig() throws {
        let configMap: NSDictionary = [
            "integrationConfig": [
                "streamId": "mock-stream-id"
            ]
        ]

        let configuration = try ConfigurationParser(configMap).parseConfiguration()

        XCTAssertFalse(configuration.automaticPushNotificationTracking)
    }

    func testParseConfigurationKeepsPushSettings() throws {
        let configMap: NSDictionary = [
            "integrationConfig": [
                "projectToken": "mock-project-token",
                "authorizationToken": "mock-authorization-token"
            ],
            "ios": [
                "appGroup": "group.com.example.app",
                "requirePushAuthorization": false
            ],
            "pushTokenTrackingFrequency": "DAILY"
        ]

        let configuration = try ConfigurationParser(configMap).parseConfiguration()

        XCTAssertFalse(configuration.automaticPushNotificationTracking)
        XCTAssertEqual(configuration.appGroup, "group.com.example.app")
        XCTAssertFalse(configuration.requirePushAuthorization)
        XCTAssertEqual(configuration.tokenTrackFrequency, .daily)
    }

    func testParseConfigurationRejectsInvalidPushTokenTrackingFrequency() {
        let configMap: NSDictionary = [
            "integrationConfig": [
                "projectToken": "mock-project-token",
                "authorizationToken": "mock-authorization-token"
            ],
            "pushTokenTrackingFrequency": "HOURLY"
        ]

        XCTAssertThrowsError(try ConfigurationParser(configMap).parseConfiguration())
    }

    func testParseConfigurationPassesInAppMessagesOfflineEnabled() throws {
        let configMap: NSDictionary = [
            "integrationConfig": [
                "projectToken": "mock-project-token",
                "authorizationToken": "mock-authorization-token"
            ],
            "inAppMessagesOfflineEnabled": true
        ]

        let configuration = try ConfigurationParser(configMap).parseConfiguration()

        XCTAssertTrue(configuration.inAppMessagesOfflineEnabled)
    }

    func testParseConfigurationKeepsInAppMessagesOfflineDisabledWhenOmitted() throws {
        let configMap: NSDictionary = [
            "integrationConfig": [
                "streamId": "mock-stream-id"
            ]
        ]

        let configuration = try ConfigurationParser(configMap).parseConfiguration()

        XCTAssertFalse(configuration.inAppMessagesOfflineEnabled)
    }

    func testParseConfigurationRejectsNonBooleanInAppMessagesOfflineEnabled() {
        let configMap: NSDictionary = [
            "integrationConfig": [
                "streamId": "mock-stream-id"
            ],
            "inAppMessagesOfflineEnabled": "true"
        ]

        XCTAssertThrowsError(try ConfigurationParser(configMap).parseConfiguration()) { error in
            guard case ExponeaDataError.invalidType(for: let property) = error else {
                return XCTFail("Unexpected error: \(error)")
            }
            XCTAssertEqual(property, "inAppMessagesOfflineEnabled")
        }
    }
}
