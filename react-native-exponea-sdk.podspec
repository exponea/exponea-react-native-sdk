require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

Pod::Spec.new do |s|
  s.name         = "react-native-exponea-sdk"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.description  = <<-DESC
                  react-native-exponea-sdk
                   DESC
  s.homepage     = "https://github.com/github_account/react-native-exponea-sdk"
  # brief license entry:
  s.license      = "MIT License"
  s.authors      = { "Exponea" => "contact@exponea.com" }
  s.platforms    = { :ios => "15.1" }
  s.source       = { :git => "https://github.com/github_account/react-native-exponea-sdk.git", :tag => "#{s.version}" }

  s.source_files = "ios/**/*.{h,m,mm,swift,cpp}"
  s.exclude_files = ["ios/Tests/*.{h,c,m,mm,swift}", "ios/build/**/*"]
  s.private_header_files = "ios/**/*.h"

  s.dependency "React-Core"
  # The native iOS SDK version this wrapper is built against. Native SDK versions newer than 5.1.0
  # are not published to CocoaPods trunk (read-only since December 2, 2026); the app's Podfile
  # declares where CocoaPods takes the pods from, see documentation/setup.md.
  s.dependency "ExponeaSDK", "5.2.0"
  s.dependency "AnyCodable-FlightSchool", "~> 0.4"

  # Check the app's Podfile for the two mistakes CocoaPods does not explain: native pods without a
  # source (reported only as a specification that cannot be found) and a native pod left on another
  # version, which CocoaPods accepts for ExponeaSDK-Notifications although it stops delivery tracking.
  # React Native's autolinking evaluates this file while the Podfile is still being read, and asking
  # CocoaPods for the Podfile then would evaluate the Podfile a second time. Use it only once loaded;
  # CocoaPods evaluates this file again when it resolves the pod.
  podfile = Pod::Config.instance.instance_variable_get(:@podfile) rescue nil
  if podfile && !$react_native_exponea_sdk_podfile_checked
    $react_native_exponea_sdk_podfile_checked = true
    begin
      native_version = s.attributes_hash["dependencies"]["ExponeaSDK"].first
      native_git = "https://github.com/exponea/exponea-ios-sdk.git"
      # Each Podfile line once, under the target that declares it. A target's `dependencies` also
      # holds the pods it inherits, which would repeat a parent's line for every nested target.
      native_pods = podfile.target_definition_list.flat_map do |target|
        where = target.root? ? "The top level of the Podfile" : "Target '#{target.name}'"
        target.non_inherited_dependencies
          .select { |d| ["ExponeaSDK", "ExponeaSDK-Notifications"].include?(d.root_name) }
          .map { |d| [where, d] }
      end

      # A spec repository other than trunk, such as a company's own, can provide the native pods, and
      # this file cannot tell whether it does. Ask for the GitHub source only when trunk is the only
      # place CocoaPods would search.
      trunk = %r{\A(?:trunk|master|https?://cdn\.cocoapods\.org/?|(?:https://github\.com/|git@github\.com:)CocoaPods/Specs(?:\.git)?/?)\z}i
      other_spec_repo = podfile.sources.any? { |source| source !~ trunk } ||
        podfile.plugins.any? { |_, options| options.is_a?(Hash) && options.keys.map(&:to_s).include?("sources") }
      from_trunk = lambda { |d| d.external_source.nil? && d.podspec_repo.nil? }
      source_missing = !other_spec_repo &&
        (native_pods.none? { |_, d| d.root_name == "ExponeaSDK" } || native_pods.any? { |_, d| from_trunk.call(d) })

      if source_missing
        Pod::UI.warn <<~MESSAGE.strip
          [react-native-exponea-sdk] Native ExponeaSDK versions newer than 5.1.0 are published on GitHub, not on CocoaPods trunk.
          Declare the native pods in your Podfile with the version this wrapper requires (#{native_version}).
          In your app target:
            pod 'ExponeaSDK', :git => '#{native_git}', :tag => '#{native_version}'
          In each notification extension target:
            pod 'ExponeaSDK-Notifications', :git => '#{native_git}', :tag => '#{native_version}'
        MESSAGE
      end

      native_pods.each do |where, d|
        tag = d.external_source && d.external_source[:tag]
        # A version taken from a spec repository is compared too, unless the message above already
        # names the lines to write.
        exact = d.requirement.requirements
        pinned = exact.first.last if d.external_source.nil? && !source_missing && exact.size == 1 && exact.first.first == "="
        declared = tag || pinned
        next if declared.nil? || declared.to_s == native_version
        message = "[react-native-exponea-sdk] #{where} installs #{d.root_name} at #{tag ? "tag" : "version"} '#{declared}', " \
          "but this wrapper requires #{native_version}. " +
          (tag ? "Set :tag => '#{native_version}' on that Podfile line." : "Set the version to '#{native_version}' on that Podfile line.")
        # Only an extension can be left behind: CocoaPods refuses another version of ExponeaSDK itself.
        if d.root_name == "ExponeaSDK-Notifications"
          message += " A notification extension on another version silently stops tracking delivered notifications."
        end
        Pod::UI.warn message
      end
    rescue StandardError
      # The check only advises. An install must not fail because of it.
    end
  end

  s.test_spec "Tests" do |test_spec|
    test_spec.source_files = "ios/Tests/*.{swift,m,mm}"
    # CocoaPods' generated test Info.plist omits CFBundleExecutable, which xctest needs to load the bundle
    test_spec.info_plist = { "CFBundleExecutable" => "$(EXECUTABLE_NAME)" }
  end

  install_modules_dependencies(s)

  # Static-framework (USE_FRAMEWORKS=static) builds need extra wiring on top of what
  # install_modules_dependencies(s) provides. Three concrete issues are addressed below:
  #
  # 1. install_modules_dependencies sets SWIFT_COMPILATION_MODE=wholemodule for static library
  #    builds. In wholemodule mode Xcode does not declare the Swift-generated ObjC header as an
  #    explicit build task output, so ObjC files can compile before it exists
  #    ('react_native_exponea_sdk-Swift.h' not found). Switch to incremental only for static
  #    builds so wholemodule optimization is preserved for dynamic/default builds.
  # 2. We re-assign pod_target_xcconfig to layer our overrides; doing so naively would drop
  #    React Native's clang C++ language standard (set by install_modules_dependencies) and
  #    misalign us with the rest of the RN graph. Re-apply rct_cxx_language_standard() so the
  #    target stays in sync.
  # 3. ObjC sources import "react_native_exponea_sdk-Swift.h" but Xcode does not always expose
  #    the generated header path on static-framework builds. We pin the header name explicitly
  #    and append the React Native + codegen + product framework header search paths for both
  #    Debug and Release configurations. Existing HEADER_SEARCH_PATHS are preserved.
  #
  # See: https://github.com/exponea/exponea-react-native-sdk/issues/138
  # CocoaPods exposes pod_target_xcconfig as a writer; the matching reader is attributes_hash.
  if ENV['USE_FRAMEWORKS'] == 'static'
    existing_xcconfig = s.attributes_hash['pod_target_xcconfig'] || {}
    merged_header_search_paths = [
      existing_xcconfig['HEADER_SEARCH_PATHS'] || '$(inherited)',
      '"$(PODS_ROOT)/../../node_modules/react-native/ReactCommon"',
      '"${PODS_CONFIGURATION_BUILD_DIR}/React/React.framework/Headers"',
      '"${PODS_CONFIGURATION_BUILD_DIR}/react-native-exponea-sdk/react_native_exponea_sdk.framework/Headers"',
      '"$(OBJECT_FILE_DIR_normal)/$(CURRENT_ARCH)"',
      '"$(DERIVED_SOURCES_DIR)"'
    ].compact.join(' ')

    s.pod_target_xcconfig = existing_xcconfig.merge(
      'HEADER_SEARCH_PATHS' => merged_header_search_paths,
      'CLANG_CXX_LANGUAGE_STANDARD' => rct_cxx_language_standard(),
      'SWIFT_COMPILATION_MODE' => 'incremental',
      'SWIFT_OBJC_INTERFACE_HEADER_NAME' => 'react_native_exponea_sdk-Swift.h'
    )
  end
end
