import 'dart:convert';
import 'dart:async';

import 'package:http/http.dart' as http;
import 'package:firebase_auth/firebase_auth.dart';
import 'firebase_phone_auth.dart';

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
  final _phoneAuth = FirebasePhoneAuth();
  static const baseUrl = String.fromEnvironment(
    'CAPTAIN_API_URL',
    defaultValue: 'https://rydo-k9sq.onrender.com',
  );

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
    if (!enabled) return null;
    try {
      await _phoneAuth.sendCode(phone);
      return null;
    } on FirebaseAuthException catch (error) {
      throw CaptainApiException(
        error.message ?? 'Could not send OTP. Try again.',
      );
    }
  }

  Future<String> uploadKycDocument(
    String kind,
    List<int> bytes,
    String filename,
  ) async {
    if (bytes.isEmpty || bytes.length > 5 * 1024 * 1024) {
      throw const CaptainApiException('Choose a valid file smaller than 5 MB.');
    }
    final upload =
        http.MultipartRequest(
            'POST',
            Uri.parse('$baseUrl/api/v1/captain/documents'),
          )
          ..headers['authorization'] = 'Bearer $token'
          ..fields['kind'] = kind
          ..files.add(
            http.MultipartFile.fromBytes('file', bytes, filename: filename),
          );
    final client = http.Client();
    try {
      final response = await http.Response.fromStream(
        await client.send(upload),
      ).timeout(const Duration(seconds: 60));
      final body = jsonDecode(response.body);
      if (response.statusCode >= 400) {
        throw CaptainApiException(body['error'] ?? 'Document upload failed');
      }
      return body['id'] as String;
    } finally {
      client.close();
    }
  }

  Future<void> verifyOtp(
    String phone,
    String code, {
    bool existingOnly = false,
  }) async {
    if (!enabled) return;
    final String idToken;
    try {
      idToken = await _phoneAuth.verifyCode(phone, code);
    } on FirebaseAuthException catch (error) {
      throw CaptainApiException(error.message ?? 'Invalid OTP. Try again.');
    }
    final result = await request('POST', '/auth/firebase', {
      'idToken': idToken,
      'existingOnly': existingOnly,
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

  Future<List<dynamic>> notifications() async =>
      (await request('GET', '/notifications')) as List<dynamic>? ?? [];

  Future<int> notificationUnreadCount() async {
    final summary = await request('GET', '/notifications?summary=1');
    return summary is Map ? summary['unreadCount'] as int? ?? 0 : 0;
  }

  Future<List<dynamic>> markNotificationsRead({String? id}) async {
    final action = id == null ? 'read-all' : '${Uri.encodeComponent(id)}/read';
    final result =
        await request('PATCH', '/notifications/$action')
            as Map<String, dynamic>;
    return result['notifications'] as List<dynamic>;
  }

  Future<Map<String, dynamic>> notificationOrder(String id) async =>
      await request('GET', '/orders/${Uri.encodeComponent(id)}')
          as Map<String, dynamic>;

  Future<Map<String, dynamic>> notificationTransaction(String id) async {
    final query = Uri(queryParameters: {'id': id}).query;
    return await request('GET', '/wallet/transactions?$query')
        as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> walletTransactions(
    String month, {
    String? after,
  }) async {
    final query = Uri(
      queryParameters: {'month': month, if (after != null) 'after': after},
    ).query;
    return await request('GET', '/wallet/transactions?$query')
        as Map<String, dynamic>;
  }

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

  Future<Map<String, dynamic>> createSupportTicket(
    String subject,
    String message, {
    String? category,
    String? orderId,
    String? requestId,
  }) async =>
      await request('POST', '/support/tickets', {
            'subject': subject,
            'message': message,
            if (category != null) 'category': category,
            if (orderId != null) 'orderId': orderId,
            if (requestId != null) 'requestId': requestId,
          })
          as Map<String, dynamic>;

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
