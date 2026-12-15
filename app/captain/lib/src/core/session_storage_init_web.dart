import 'package:flutter_secure_storage_web/flutter_secure_storage_web.dart';
import 'package:flutter_web_plugins/flutter_web_plugins.dart';

// Register before the first session operation, including when a development
// runner still has a plugin registrant from before storage was added.
void initializeSessionStorage() {
  FlutterSecureStorageWeb.registerWith(webPluginRegistrar);
}
