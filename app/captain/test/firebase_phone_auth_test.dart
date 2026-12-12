import 'package:captain/src/core/firebase_phone_auth.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('normalizes Indian phone input and preserves international numbers', () {
    expect(normalizeCaptainPhone('81220 84966'), '+918122084966');
    expect(normalizeCaptainPhone('+91 81220 84966'), '+918122084966');
    expect(normalizeCaptainPhone('+16505551234'), '+16505551234');
    for (final invalid in ['812', '918122084966', '+01234567890', 'phone']) {
      expect(() => normalizeCaptainPhone(invalid), throwsFormatException);
    }
  });
}
