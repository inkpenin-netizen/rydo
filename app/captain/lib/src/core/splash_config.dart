import 'dart:convert';
import 'package:http/http.dart' as http;
import 'captain_api.dart';

/// The admin backend is separate from the development Captain API.
class SplashConfig {
  static const baseUrl = String.fromEnvironment(
    'ADMIN_API_URL',
    defaultValue: CaptainApi.baseUrl,
  );

  static Future<Uri?> videoUrl({http.Client? client, String? endpoint}) async {
    final base = endpoint ?? baseUrl;
    if (base.isEmpty) return null;
    final connection = client ?? http.Client();
    try {
      final response = await connection
          .get(
            Uri.parse(
              '${base.replaceFirst(RegExp(r"/+$"), "")}/api/public/captain/splash',
            ),
            headers: {'accept': 'application/json'},
          )
          .timeout(const Duration(seconds: 2));
      if (response.statusCode != 200) return null;
      final body = jsonDecode(response.body);
      final value = body is Map ? body['videoUrl'] : null;
      if (value is! String) return null;
      final uri = Uri.tryParse(value);
      return uri != null &&
              uri.scheme == 'https' &&
              uri.host.isNotEmpty &&
              uri.userInfo.isEmpty
          ? uri
          : null;
    } catch (_) {
      return null;
    } finally {
      if (client == null) connection.close();
    }
  }
}
