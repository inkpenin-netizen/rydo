import 'dart:convert';
import 'dart:async';

import 'package:http/http.dart' as http;

class CaptainApiException implements Exception {
  const CaptainApiException(
    this.message, {
    this.statusCode,
    this.isNetwork = false,
  });
  final String message;
  final int? statusCode;
  final bool isNetwork;
  @override
  String toString() => message;
}

class CaptainApi {
  CaptainApi._();

  static final instance = CaptainApi._();
  static const baseUrl = String.fromEnvironment('CAPTAIN_API_URL');

  String? token;
  String? currentOrderId;
  bool get enabled => baseUrl.isNotEmpty;

  Future<dynamic> request(
    String method,
    String path, [
    Map<String, dynamic>? data,
  ]) async {
    if (!enabled) return null;
    final response = http.Request(method, Uri.parse('$baseUrl/api/v1$path'));
    response.headers['accept'] = 'application/json';
    if (token != null) response.headers['authorization'] = 'Bearer $token';
    if (data != null) {
      response.headers['content-type'] = 'application/json';
      response.body = jsonEncode(data);
    }
    final client = http.Client();
    try {
      final result = await client
          .send(response)
          .timeout(const Duration(seconds: 15));
      final decoded = jsonDecode(await result.stream.bytesToString());
      if (result.statusCode >= 400) {
        if (result.statusCode == 401) {
          token = null;
          currentOrderId = null;
        }
        throw CaptainApiException(
          decoded is Map
              ? '${decoded['error'] ?? 'Request failed'}'
              : 'Request failed',
          statusCode: result.statusCode,
        );
      }
      return decoded;
    } on http.ClientException catch (_) {
      throw const CaptainApiException(
        'Check your connection and try again.',
        isNetwork: true,
      );
    } on TimeoutException catch (_) {
      throw const CaptainApiException(
        'The connection timed out.',
        isNetwork: true,
      );
    } finally {
      client.close();
    }
  }

  Future<String?> sendOtp(String phone) async {
    final result = await request('POST', '/auth/otp/request', {'phone': phone});
    return result?['devOtp'] as String?;
  }

  Future<void> verifyOtp(
    String phone,
    String code, {
    bool existingOnly = false,
  }) async {
    final result = await request('POST', '/auth/otp/verify', {
      'phone': phone,
      'code': code,
      if (existingOnly) 'existingOnly': true,
    });
    token = result?['token'] as String?;
    currentOrderId = null;
  }

  Future<void> login(String identifier, String password) async {
    final result = await request('POST', '/auth/login', {
      'identifier': identifier,
      'password': password,
    });
    token = result?['token'] as String?;
    currentOrderId = null;
  }

  Future<void> setCredentials(String username, String password) async {
    await request('POST', '/auth/credentials', {
      'username': username,
      'password': password,
    });
  }

  Future<void> setAvailability(bool online) async =>
      request('PATCH', '/captain/availability', {'online': online});

  Future<Map<String, dynamic>?> dashboard() async =>
      (await request('GET', '/dashboard')) as Map<String, dynamic>?;

  Future<Map<String, dynamic>?> earnings() async =>
      (await request('GET', '/earnings')) as Map<String, dynamic>?;

  Future<Map<String, dynamic>?> wallet() async =>
      (await request('GET', '/wallet')) as Map<String, dynamic>?;

  Future<Map<String, dynamic>?> profile() async =>
      (await request('GET', '/captain/me')) as Map<String, dynamic>?;

  Future<Map<String, dynamic>?> updateProfile(
    Map<String, dynamic> changes,
  ) async =>
      (await request('PATCH', '/captain/me', changes)) as Map<String, dynamic>?;

  Future<void> deleteAccount() async {
    await request('DELETE', '/captain/me');
    token = null;
    currentOrderId = null;
  }

  Future<Map<String, dynamic>?> settings() async =>
      (await request('GET', '/captain/settings')) as Map<String, dynamic>?;

  Future<Map<String, dynamic>?> updateSettings(
    Map<String, dynamic> changes,
  ) async =>
      (await request('PATCH', '/captain/settings', changes))
          as Map<String, dynamic>?;

  Future<List<dynamic>> supportTickets() async =>
      (await request('GET', '/support/tickets')) as List<dynamic>? ?? [];

  Future<void> createSupportTicket(String subject, String message) async =>
      request('POST', '/support/tickets', {
        'subject': subject,
        'message': message,
      });

  Future<List<dynamic>> orderHistory() async =>
      (await request('GET', '/orders')) as List<dynamic>? ?? [];

  Future<List<Map<String, dynamic>>> loadAvailableOrders() async {
    final result = await request('GET', '/orders?status=requested') as List?;
    return [
      for (final order in result ?? const [])
        if (order is Map) Map<String, dynamic>.from(order),
    ];
  }

  Future<Map<String, dynamic>?> loadAvailableOrder() async =>
      (await loadAvailableOrders()).firstOrNull;

  Future<void> acceptOrder(String orderId) async {
    await request('POST', '/orders/$orderId/actions/accepted', {});
    currentOrderId = orderId;
  }

  Future<Map<String, dynamic>?> createTestOrder() async =>
      (await request('POST', '/dev/orders', {})) as Map<String, dynamic>?;

  Future<Map<String, dynamic>?> loadCurrentOrder() async {
    if (currentOrderId == null) return null;
    return (await request('GET', '/orders/$currentOrderId'))
        as Map<String, dynamic>?;
  }

  Future<void> orderAction(String action, [Map<String, dynamic>? data]) async {
    if (enabled && currentOrderId == null) {
      throw StateError('Select an order before continuing');
    }
    await request(
      'POST',
      '/orders/$currentOrderId/actions/$action',
      data ?? {},
    );
  }
}
