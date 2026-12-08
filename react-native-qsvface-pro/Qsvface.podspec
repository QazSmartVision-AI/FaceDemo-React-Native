require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

Pod::Spec.new do |s|
  s.name         = "Qsvface"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.homepage     = package["homepage"]
  s.license      = package["license"]
  s.authors      = package["author"]

  s.platforms    = { :ios => "16.0" }
  s.source       = { :git => "https://github.com/QazSmartVision-AI/FaceDemo-React-Native.git", :tag => "v#{s.version}" }

  s.source_files = "ios/*.{h,m,mm,swift}"
  s.private_header_files = "ios/Qsvface.h"

  # The prebuilt Face SDK (QSVFacePro.xcframework) ships inside this module.
  s.vendored_frameworks = "ios/Frameworks/QSVFacePro.xcframework"
  s.pod_target_xcconfig = { "DEFINES_MODULE" => "YES" }

  install_modules_dependencies(s)
end
