import 'dart:async';
import 'dart:convert';

import 'package:captain/src/core/captain_api.dart';
import 'package:captain/src/core/captain_tabs.dart';
import 'package:captain/src/features/notifications/notifications_screen.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

void main() {
  final api = CaptainApi.instance;
  const centre = MaterialApp(home: NotificationsScreen());
  http.Response json(Object value, [int status = 200]) =>
      http.Response(jsonEncode(value), status);

  setUp(() => api.token = 'notifications-test');
  tearDown(() => api.token = null);

  Map<String, dynamic> item(
    String id,
    String title, {
    String category = 'general',
    bool read = false,
    DateTime? date,
    String? orderId,
    String? transactionId,
  }) => {
    'id': id,
    'title': title,
    'body': 'Update details for $title',
    'category': category,
    'read': read,
    'createdAt': (date ?? DateTime.now()).toIso8601String(),
    if (orderId != null) 'orderId': orderId,
    if (transactionId != null) 'transactionId': transactionId,
  };

  Future<void> tap(WidgetTester tester, Finder target) async {
    await tester.ensureVisible(target);
    await tester.pump();
    await tester.tap(target);
    await tester.pumpAndSettle();
  }

  testWidgets(
    'foreground polling picks up new records and settings uses the existing route',
    (tester) async {
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      var loads = 0;
      await http.runWithClient(
        () async {
          await tester.pumpWidget(
            MaterialApp(
              home: const NotificationsScreen(),
              routes: {
                '/settings': (_) =>
                    const Scaffold(body: Text('Settings destination')),
              },
            ),
          );
          await tester.pumpAndSettle();
          expect(find.text('No Notifications Yet'), findsOneWidget);
          await tester.pump(const Duration(seconds: 30));
          await tester.pumpAndSettle();
          expect(find.text('Service update'), findsOneWidget);
          expect(find.text('1 unread notification'), findsOneWidget);
          expect(loads, 2);
          await tap(tester, find.byTooltip('Notification actions'));
          expect(find.text('Clear Read Notifications'), findsNothing);
          await tap(tester, find.text('Notification Settings'));
          expect(find.text('Settings destination'), findsOneWidget);
          await tester.pump(const Duration(seconds: 30));
          expect(loads, 2);
        },
        () => MockClient(
          (_) async =>
              json(++loads == 1 ? [] : [item('update', 'Service update')]),
        ),
      );
    },
    skip: !api.enabled,
  );

  testWidgets(
    'loads, filters, and opens linked or unavailable records on a narrow screen',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(320, 950));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      final now = DateTime.now();
      final rows = [
        item(
          'new-order',
          'Package assigned',
          category: 'orders',
          orderId: 'ORD-1',
        ),
        item(
          'paid',
          'Delivery earnings',
          category: 'payments',
          transactionId: 'TX-1',
          read: true,
          date: DateTime(now.year, now.month, now.day - 1, 12),
        ),
      ];
      final firstLoad = Completer<http.Response>();
      var loads = 0;
      final reads = <String>[];
      await http.runWithClient(
        () async {
          await tester.pumpWidget(centre);
          expect(
            find.bySemanticsLabel('Loading notifications'),
            findsOneWidget,
          );
          firstLoad.complete(json([...rows, rows.first]));
          await tester.pumpAndSettle();
          expect(find.text('Package assigned'), findsOneWidget);
          expect(find.text('Today'), findsOneWidget);
          expect(find.text('Yesterday'), findsWidgets);
          expect(find.text('1 unread notification'), findsOneWidget);
          await tap(tester, find.text('Orders (1)'));
          expect(find.text('Delivery earnings'), findsNothing);
          expect(loads, 1);
          await tap(tester, find.text('Package assigned'));
          expect(
            find.text('The linked record is no longer available.'),
            findsOneWidget,
          );
          expect(reads, ['/api/v1/notifications/new-order/read']);
          Navigator.of(
            tester.element(
              find.text('The linked record is no longer available.'),
            ),
          ).pop();
          await tester.pumpAndSettle();
          expect(find.text('0 unread notifications'), findsOneWidget);
          await tap(tester, find.text('Payments'));
          await tap(tester, find.text('Delivery earnings'));
          expect(find.text('Transaction TX-1'), findsOneWidget);
          expect(find.text('₹72.00'), findsOneWidget);
          expect(tester.takeException(), isNull);
        },
        () => MockClient((request) async {
          expect(request.headers['authorization'], 'Bearer notifications-test');
          if (request.method == 'PATCH') {
            reads.add(request.url.path);
            rows.first['read'] = true;
            return json({'notifications': rows, 'unreadCount': 0});
          }
          if (request.url.path.endsWith('/orders/ORD-1')) {
            return json({'error': 'Expired'}, 404);
          }
          if (request.url.queryParameters['id'] == 'TX-1') {
            return json({'id': 'TX-1', 'amountPaise': 7200});
          }
          loads++;
          return firstLoad.future;
        }),
      );
    },
    skip: !api.enabled,
  );

  testWidgets(
    'failed mark-all keeps unread counts and retry synchronizes Home',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(500, 1000));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      final rows = [
        item('one', 'Service message'),
        item('two', 'Document reminder', category: 'documents'),
      ];
      var writes = 0;
      await http.runWithClient(
        () async {
          await tester.pumpWidget(
            MaterialApp(
              home: const CaptainTabs(initialTab: CaptainTab.home),
              routes: {'/notifications': (_) => const NotificationsScreen()},
            ),
          );
          await tester.pumpAndSettle();
          final homeBell = find.byTooltip('Notifications');
          final badge = find.descendant(
            of: homeBell,
            matching: find.byType(Badge),
          );
          expect(tester.widget<Badge>(badge).isLabelVisible, isTrue);
          await tap(tester, homeBell);
          await tap(tester, find.text('Mark all as read'));
          expect(
            find.text('Could not mark notifications as read. Try again.'),
            findsOneWidget,
          );
          expect(find.text('2 unread notifications'), findsOneWidget);
          await tap(tester, find.text('Mark all as read'));
          expect(find.text('0 unread notifications'), findsOneWidget);
          await tester.pageBack();
          await tester.pumpAndSettle();
          expect(tester.widget<Badge>(badge).isLabelVisible, isFalse);
          expect(writes, 2);
        },
        () => MockClient((request) async {
          final path = request.url.path;
          if (path.endsWith('/dashboard')) return json({'online': false});
          if (path.endsWith('/orders')) return json([]);
          if (path.endsWith('/captain/me')) {
            return json({'name': 'Test Captain'});
          }
          if (request.url.queryParameters['summary'] == '1') {
            return json({
              'unreadCount': rows.where((item) => item['read'] == false).length,
            });
          }
          if (path.endsWith('/read-all')) {
            if (++writes == 1) return json({'error': 'Unavailable'}, 503);
            for (final item in rows) {
              item['read'] = true;
            }
            return json({'notifications': rows, 'unreadCount': 0});
          }
          return json(rows);
        }),
      );
    },
    skip: !api.enabled,
  );

  testWidgets(
    'retries network failure, shows empty feed, then refreshes and paginates',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(440, 1000));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      var loads = 0;
      final rows = [
        for (var index = 0; index < 22; index++)
          item(
            'id-$index',
            'Notification row $index',
            read: true,
            date: DateTime.now().subtract(Duration(minutes: index)),
          ),
      ];
      await http.runWithClient(
        () async {
          await tester.pumpWidget(centre);
          await tester.pumpAndSettle();
          expect(find.text('No internet connection'), findsOneWidget);
          await tap(tester, find.text('Try Again'));
          expect(find.text('No Notifications Yet'), findsOneWidget);
          await tester.drag(
            find.byType(CustomScrollView),
            const Offset(0, 400),
          );
          await tester.pumpAndSettle();
          expect(find.text('Notification row 0'), findsOneWidget);
          final more = find.text('Load more notifications');
          final mainScroll = find
              .descendant(
                of: find.byType(CustomScrollView),
                matching: find.byType(Scrollable),
              )
              .first;
          await tester.scrollUntilVisible(more, 520, scrollable: mainScroll);
          await tap(tester, more);
          await tester.scrollUntilVisible(
            find.text('Notification row 21'),
            280,
            scrollable: mainScroll,
          );
          expect(find.text('Notification row 21'), findsOneWidget);
          expect(loads, 3);
        },
        () => MockClient((_) async {
          if (++loads == 1) throw http.ClientException('offline');
          return json(loads == 2 ? [] : rows);
        }),
      );
    },
    skip: !api.enabled,
  );
}
