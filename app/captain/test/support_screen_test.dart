import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

import 'package:captain/src/core/captain_api.dart';
import 'package:captain/src/features/support/support_screen.dart';

void main() {
  const notice = 'Live support is not currently connected';
  const screen = MaterialApp(home: SupportScreen(bottomClearance: 104));
  final api = CaptainApi.instance;
  http.Response response(Object data, [int status = 200]) =>
      http.Response(jsonEncode(data), status);
  Future<void> tap(WidgetTester tester, Finder finder) async {
    await tester.ensureVisible(finder);
    await tester.pump();
    await tester.tap(finder);
    await tester.pumpAndSettle();
  }

  for (final width in [320.0, 500.0]) {
    testWidgets('quick help and FAQ at ${width.toInt()} dp', (tester) async {
      await tester.binding.setSurfaceSize(Size(width, 1050));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      await tester.pumpWidget(screen);
      await tester.pumpAndSettle();
      expect(find.text('Help & Support'), findsOneWidget);
      expect(find.byTooltip('Notifications'), findsOneWidget);
      expect(find.byTooltip('Profile'), findsOneWidget);
      expect(find.textContaining('Sign in, go Online'), findsNothing);
      await tap(tester, find.text('How do I receive orders?'));
      expect(find.textContaining('Sign in, go Online'), findsOneWidget);
      await tap(tester, find.text('Why can’t I see an order?'));
      expect(find.textContaining('Sign in, go Online'), findsNothing);
      expect(find.textContaining('A request may expire'), findsOneWidget);
      await tester.drag(find.byType(CustomScrollView), const Offset(0, 700));
      await tester.pumpAndSettle();
      await tap(tester, find.text('Wallet'));
      expect(find.text('How do I receive orders?'), findsNothing);
      expect(
        find.text('Can I add a bank account or withdraw?'),
        findsOneWidget,
      );
      expect(find.textContaining(notice), findsOneWidget);
      await tap(tester, find.text('Raise a Ticket'));
      expect(find.text('Earnings and wallet'), findsOneWidget);
      expect(find.text('Submit Ticket'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets(
    'ticket validation, failed submit, retry, history and details',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(360, 1050));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      api.token = 'test-token';
      addTearDown(() => api.token = null);
      final submissions = <Map<String, dynamic>>[];
      final pendingSubmit = Completer<http.Response>();
      final rows = <Map<String, dynamic>>[];
      await http.runWithClient(
        () async {
          await tester.pumpWidget(screen);
          await tester.pumpAndSettle();
          await tester.scrollUntilVisible(find.text('No Tickets Yet'), 160);
          expect(find.text('No Tickets Yet'), findsOneWidget);
          await tap(tester, find.text('Raise a Ticket'));
          await tap(tester, find.text('Submit Ticket'));
          expect(find.text('This field is required'), findsWidgets);
          await tap(tester, find.byType(DropdownButtonFormField<String>));
          await tap(tester, find.text('Other').last);
          await tester.enterText(
            find.widgetWithText(TextFormField, 'Enter a short subject'),
            'Example question',
          );
          await tester.enterText(
            find.widgetWithText(
              TextFormField,
              'Provide a detailed description of the issue...',
            ),
            '   ',
          );
          await tap(tester, find.text('Submit Ticket'));
          expect(submissions, isEmpty);
          await tester.enterText(
            find.widgetWithText(
              TextFormField,
              'Provide a detailed description of the issue...',
            ),
            'Please check my request.',
          );
          await tester.tap(find.text('Submit Ticket'));
          await tester.pump();
          expect(submissions.length, 1);
          expect(
            tester.widget<FilledButton>(find.byType(FilledButton)).onPressed,
            isNull,
          );
          pendingSubmit.complete(response({'error': 'Unavailable'}, 503));
          await tester.pumpAndSettle();
          expect(find.text('Server is unavailable'), findsOneWidget);
          await tap(tester, find.text('Try Again'));
          expect(submissions.length, 2);
          expect(submissions.last['requestId'], submissions.first['requestId']);
          expect(
            find.textContaining('Ticket submitted. Reference: REF-1'),
            findsOneWidget,
          );
          await tester.scrollUntilVisible(
            find.text('Example question'),
            160,
            scrollable: find
                .descendant(
                  of: find.byType(CustomScrollView),
                  matching: find.byType(Scrollable),
                )
                .first,
          );
          expect(find.text('Older ticket'), findsOneWidget);
          expect(find.text('Open'), findsNWidgets(2));
          await tap(tester, find.text('Example question'));
          expect(find.text('Ticket Details'), findsOneWidget);
          expect(find.text('Please check my request.'), findsOneWidget);
          expect(tester.takeException(), isNull);
        },
        () => MockClient((request) async {
          expect(request.headers['authorization'], 'Bearer test-token');
          if (request.method == 'GET') return response(rows);
          submissions.add(jsonDecode(request.body) as Map<String, dynamic>);
          if (submissions.length == 1) return pendingSubmit.future;
          rows.addAll([
            {
              'id': 'REF-1',
              'subject': 'Example question',
              'message': 'Please check my request.',
              'category': 'other',
              'status': 'open',
              'createdAt': '2026-12-10T08:00:00.000Z',
            },
            {
              'id': 'REF-0',
              'subject': 'Older ticket',
              'message': 'Legacy record',
              'status': 'open',
              'createdAt': '2026-12-09T08:00:00.000Z',
            },
          ]);
          return response(rows.first, 201);
        }),
      );
    },
    skip: !api.enabled,
  );

  testWidgets('history shows a connection error and a retry', (tester) async {
    await tester.binding.setSurfaceSize(const Size(400, 1050));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    api.token = 'test-token';
    addTearDown(() => api.token = null);
    var attempts = 0;
    await http.runWithClient(
      () async {
        await tester.pumpWidget(screen);
        await tester.pumpAndSettle();
        await tester.scrollUntilVisible(find.text('Try Again'), 150);
        expect(find.text('No internet connection'), findsOneWidget);
        expect(find.textContaining(notice), findsOneWidget);
        await tap(tester, find.text('Try Again'));
        expect(attempts, 2);
        expect(find.text('No Tickets Yet'), findsOneWidget);
      },
      () => MockClient((_) async {
        if (++attempts == 1) throw http.ClientException('offline');
        return response([]);
      }),
    );
  }, skip: !api.enabled);
}
