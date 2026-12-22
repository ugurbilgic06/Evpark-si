# Adds the test target that runs inside the app, and its scheme, to a throwaway copy of App.xcodeproj. ruby prepare.rb App.xcodeproj FOLDER
require "xcodeproj"
path, here = ARGV
project = Xcodeproj::Project.open(path)
app = project.targets.find { |t| t.name == "App" } or abort "no target App"
test = project.new_target(:unit_test_bundle, "EvparkBuy", :ios, "16.0", nil, :swift)
group = project.main_group.new_group("EvparkBuy")
test.add_file_references([group.new_file(File.join(here, "Buy.swift"))])
test.add_resources([group.new_file(File.join(here, "Products.storekit"))])
test.add_dependency(app)
test.build_configurations.each do |c|
  c.build_settings.merge!("TEST_HOST" => "$(BUILT_PRODUCTS_DIR)/App.app/App", "BUNDLE_LOADER" => "$(TEST_HOST)", "PRODUCT_BUNDLE_IDENTIFIER" => "si.evpark.app.buy",
    "PRODUCT_NAME" => "$(TARGET_NAME)", "GENERATE_INFOPLIST_FILE" => "YES", "SWIFT_VERSION" => "5.0", "TARGETED_DEVICE_FAMILY" => "1", "IPHONEOS_DEPLOYMENT_TARGET" => "16.0")
end
project.save
scheme = Xcodeproj::XCScheme.new
scheme.add_build_target(app)
scheme.add_test_target(test)
scheme.set_launch_target(app)
scheme.save_as(path, "EvparkBuy", true)
puts "targets: #{project.targets.map(&:name).join(', ')}"
