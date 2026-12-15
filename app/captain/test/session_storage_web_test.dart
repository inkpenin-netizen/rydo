@TestOn('browser')
library;

import 'package:captain/src/core/session_storage_init_web.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('explicit browser registration persists across reinitialization', () async {
    // Reproduce a runner without the secure-storage web registration.
    initializeSessionStorage();
    const storage = FlutterSecureStorage();
    const key = 'rider_storage_regression_test';
    addTearDown(() => storage.delete(key: key));
    await storage.write(key: key, value: 'test-session');
    initializeSessionStorage();
    expect(await storage.read(key: key), 'test-session');
    await storage.delete(key: key);
    expect(await storage.read(key: key), isNull);
  });
}
