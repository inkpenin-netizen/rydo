import 'dart:convert';

import 'package:http/http.dart' as http;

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
        throw Exception(decoded is Map ? decoded['error'] : 'Request failed');
      }
      return decoded;
    } finally {
      client.close();
    }
  }

  Future<String?> sendOtp(String phone) async {
    final result = await request('POST', '/auth/otp/request', {'phone': phone});
    return result?['devOtp'] as String?;
  }

  Future<void> verifyOtp(String phone, String code) async {
    final result = await request('POST', '/auth/otp/verify', {
      'phone': phone,
      'code': code,
    });
    token = result?['token'] as String?;
    currentOrderId = null;
  }

  Future<void> setAvailability(bool online) async =>
      request('PATCH', '/captain/availability', {'online': online});

  Future<Map<String, dynamic>?> dashboard() async =>
      (await request('GET', '/dashboard')) as Map<String, dynamic>?;

  Future<Map<String, dynamic>?> loadAvailableOrder() async {
    final result = await request('GET', '/orders?status=requested');
    if (result == null) return null;
    final orders = result as List<dynamic>;
    if (orders.isEmpty) {
      currentOrderId = null;
      return null;
    }
    final order = Map<String, dynamic>.from(orders.first as Map);
    currentOrderId = order['id'] as String?;
    return order;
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
