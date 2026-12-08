#import "Qsvface.h"
#import "Qsvface-Swift.h"

// The TurboModule. Each method forwards to the Swift QsvfaceBackend, passing blocks that drive
// the React Native promise. The Swift side does the Face SDK work off the main thread.
@implementation Qsvface {
  QsvfaceBackend *_backend;
}

- (instancetype)init {
  if (self = [super init]) {
    _backend = [QsvfaceBackend new];
  }
  return self;
}

// Wraps RN's resolve/reject so the Swift backend can stay framework-agnostic.
static void (^resolver(RCTPromiseResolveBlock resolve))(id) {
  return ^(id value) { resolve(value); };
}
static void (^rejecter(RCTPromiseRejectBlock reject))(NSString *, NSString *) {
  return ^(NSString *code, NSString *message) { reject(code, message, nil); };
}

- (void)edition:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  [_backend editionWithResolve:resolver(resolve) reject:rejecter(reject)];
}

- (void)applicationId:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  [_backend applicationIdWithResolve:resolver(resolve) reject:rejecter(reject)];
}

- (void)create:(NSString *)license resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  [_backend create:license resolve:resolver(resolve) reject:rejecter(reject)];
}

- (void)close:(double)handle resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  [_backend close:handle resolve:resolver(resolve) reject:rejecter(reject)];
}

- (void)imageFromFile:(NSString *)path maxEdge:(double)maxEdge
              resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  [_backend imageFromFile:path maxEdge:maxEdge resolve:resolver(resolve) reject:rejecter(reject)];
}

- (void)imageFromBase64:(NSString *)base64 maxEdge:(double)maxEdge
                resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  [_backend imageFromBase64:base64 maxEdge:maxEdge resolve:resolver(resolve) reject:rejecter(reject)];
}

- (void)imageDispose:(double)imageId resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  [_backend imageDispose:imageId resolve:resolver(resolve) reject:rejecter(reject)];
}

- (void)imageCrop:(double)imageId left:(double)left top:(double)top right:(double)right bottom:(double)bottom
             size:(double)size mirror:(BOOL)mirror quality:(double)quality
          resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  [_backend imageCrop:imageId left:left top:top right:right bottom:bottom size:size mirror:mirror
              quality:quality resolve:resolver(resolve) reject:rejecter(reject)];
}

- (void)detect:(double)handle imageId:(double)imageId
       resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  [_backend detect:handle imageId:imageId resolve:resolver(resolve) reject:rejecter(reject)];
}

- (void)checkLiveness:(double)handle imageId:(double)imageId faceIndex:(double)faceIndex
              resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  [_backend checkLiveness:handle imageId:imageId faceIndex:faceIndex
                  resolve:resolver(resolve) reject:rejecter(reject)];
}

- (void)extractTemplate:(double)handle imageId:(double)imageId faceIndex:(double)faceIndex
                resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  [_backend extractTemplate:handle imageId:imageId faceIndex:faceIndex
                    resolve:resolver(resolve) reject:rejecter(reject)];
}

- (void)analyzeAttributes:(double)handle imageId:(double)imageId faceIndex:(double)faceIndex
                  resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  [_backend analyzeAttributes:handle imageId:imageId faceIndex:faceIndex
                      resolve:resolver(resolve) reject:rejecter(reject)];
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params {
  return std::make_shared<facebook::react::NativeQsvfaceSpecJSI>(params);
}

+ (NSString *)moduleName {
  return @"Qsvface";
}

@end
