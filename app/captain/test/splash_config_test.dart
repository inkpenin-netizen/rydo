import 'package:captain/src/core/splash_config.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

void main() {
  test('fetches published video without sending account credentials', () async {
    final client = MockClient((request) async {
      expect(request.url.path, '/api/public/captain/splash');
      expect(request.headers.containsKey('authorization'), isFalse);
      return http.Response(
        '{"videoUrl":"https://cdn.example/splash.mp4"}',
        200,
      );
    });
    expect(
      (await SplashConfig.videoUrl(
        client: client,
        endpoint: 'https://admin.example/',
      ))?.host,
      'cdn.example',
    );
  });
  test('invalid config and server errors fall back to bundled video', () async {
    for (final body in [
      '{"videoUrl":null}',
      '{"videoUrl":"http://unsafe.example/video.mp4"}',
      '{"videoUrl":"javascript:bad"}',
      'invalid',
      '[]',
    ]) {
      expect(
        await SplashConfig.videoUrl(
          client: MockClient((_) async => http.Response(body, 200)),
          endpoint: 'https://admin.example',
        ),
        isNull,
      );
    }
    expect(
      await SplashConfig.videoUrl(
        client: MockClient((_) async => http.Response('Unavailable', 503)),
        endpoint: 'https://admin.example',
      ),
      isNull,
    );
    expect(
      await SplashConfig.videoUrl(
        client: MockClient((_) async => throw http.ClientException('offline')),
        endpoint: 'https://admin.example',
      ),
      isNull,
    );
  });
}
