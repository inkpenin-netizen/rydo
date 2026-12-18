import 'dart:async';
import 'dart:convert';

import 'package:captain/src/core/captain_api.dart';
import 'package:captain/src/core/captain_tabs.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

void main() {
  const app = MaterialApp(home: CaptainTabs(initialTab: CaptainTab.profile));
  const png =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9KfS8AAAAASUVORK5CYII=';
  final api = CaptainApi.instance;
  http.Response response(Object body, [int status = 200]) =>
      http.Response(jsonEncode(body), status);
  final save = find.ancestor(
    of: find.text('Save Profile'),
    matching: find.byWidgetPredicate((widget) => widget is FilledButton),
  );
  Finder field(String label) => find.widgetWithText(TextFormField, label);
  Finder tab(CaptainTab tab) => find.byKey(ValueKey(tab));

  setUp(() {
    api.token = null;
    FlutterSecureStorage.setMockInitialValues({});
  });
  tearDown(() => api.token = null);

  testWidgets(
    'signed-out view uses the active profile tab without edit controls',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(320, 750));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      await tester.pumpWidget(app);
      await tester.pumpAndSettle();
      expect(find.text('My Profile'), findsOneWidget);
      expect(
        find.text('Sign in to view and edit your profile.'),
        findsOneWidget,
      );
      expect(find.byType(TextFormField), findsNothing);
      expect(tab(CaptainTab.profile), findsOneWidget);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets('validates, preserves edits on failure, and saves once', (
    tester,
  ) async {
    await tester.binding.setSurfaceSize(const Size(500, 1050));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    api.token = 'profile-test';
    final writes = <Map<String, dynamic>>[];
    final firstWrite = Completer<http.Response>();
    final profile = <String, dynamic>{
      'name': 'Test Captain',
      'email': 'test@example.com',
      'city': 'Chennai',
      'phone': '9876543210',
      'photoData': png,
    };
    await http.runWithClient(
      () async {
        await tester.pumpWidget(app);
        await tester.pumpAndSettle();
        expect(find.text('Test Captain'), findsWidgets);
        expect(
          tester
              .widget<TextField>(
                find.descendant(
                  of: field('Phone number'),
                  matching: find.byType(TextField),
                ),
              )
              .readOnly,
          isTrue,
        );
        expect(tester.widget<FilledButton>(save).onPressed, isNull);
        await tester.enterText(field('Email'), 'invalid');
        await tester.pump();
        expect(find.text('Enter a valid email address.'), findsOneWidget);
        expect(tester.widget<FilledButton>(save).onPressed, isNull);
        await tester.enterText(field('Email'), 'test@example.com');
        await tester.enterText(field('Full name'), 'Updated Captain');
        await tester.enterText(field('City'), 'Pune');
        await tester.pump();
        await tester.ensureVisible(save);
        await tester.tap(save);
        await tester.pump();
        expect(writes.length, 1);
        final progress = find.ancestor(
          of: find.text('Saving profile…'),
          matching: find.byWidgetPredicate((widget) => widget is FilledButton),
        );
        expect(tester.widget<FilledButton>(progress).onPressed, isNull);
        firstWrite.complete(response({'error': 'Unavailable'}, 503));
        await tester.pumpAndSettle();
        expect(
          find.text('Could not save your profile. Try again.'),
          findsOneWidget,
        );
        expect(find.text('Updated Captain'), findsOneWidget);
        await tester.ensureVisible(save);
        await tester.tap(save);
        await tester.pumpAndSettle();
        expect(writes.last, {'name': 'Updated Captain', 'city': 'Pune'});
        expect(find.text('Profile updated successfully'), findsOneWidget);
        expect(tester.widget<FilledButton>(save).onPressed, isNull);
        await tester.tap(tab(CaptainTab.home));
        await tester.pumpAndSettle();
        expect(find.text('Updated Captain'), findsOneWidget);
        expect(
          find.descendant(
            of: find.byTooltip('Profile'),
            matching: find.byType(CircleAvatar),
          ),
          findsOneWidget,
        );
        await tester.tap(tab(CaptainTab.profile));
        await tester.pumpAndSettle();
        await tester.tap(find.byTooltip('Change photo'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('Remove Photo'));
        await tester.pumpAndSettle();
        expect(writes.last, {'photoData': null});
        expect(find.text('Profile photo removed'), findsOneWidget);
        await tester.tap(tab(CaptainTab.profile));
        expect(tester.takeException(), isNull);
      },
      () => MockClient((request) async {
        expect(request.headers['authorization'], 'Bearer profile-test');
        if (request.url.path.endsWith('/orders')) return response([]);
        if (request.url.path.endsWith('/dashboard')) {
          return response({'online': false});
        }
        if (request.method == 'PATCH') {
          writes.add(jsonDecode(request.body) as Map<String, dynamic>);
          if (writes.length == 1) return firstWrite.future;
          profile.addAll(writes.last);
        }
        return response(profile);
      }),
    );
  }, skip: !api.enabled);

  testWidgets(
    'camera permission denial explains recovery without a write',
    (tester) async {
      api.token = 'profile-test';
      const picker = MethodChannel('plugins.flutter.io/image_picker');
      final messenger = tester.binding.defaultBinaryMessenger;
      messenger.setMockMethodCallHandler(picker, (_) async {
        throw PlatformException(code: 'camera_access_denied');
      });
      addTearDown(() => messenger.setMockMethodCallHandler(picker, null));
      await http.runWithClient(
        () async {
          await tester.pumpWidget(app);
          await tester.pumpAndSettle();
          await tester.tap(find.byTooltip('Change photo'));
          await tester.pumpAndSettle();
          await tester.tap(find.text('Take Photo'));
          await tester.pumpAndSettle();
          expect(find.text('Photo access denied'), findsOneWidget);
        },
        () => MockClient((request) async {
          expect(request.method, 'GET');
          return response({'name': 'Test Captain', 'city': 'Chennai'});
        }),
      );
    },
    skip: !api.enabled,
    variant: const TargetPlatformVariant({TargetPlatform.android}),
  );

  testWidgets('tab changes prompt for unsaved edits and can discard', (
    tester,
  ) async {
    await tester.binding.setSurfaceSize(const Size(392, 950));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    api.token = 'profile-test';
    await http.runWithClient(
      () async {
        await tester.pumpWidget(app);
        await tester.pumpAndSettle();
        await tester.enterText(field('Full name'), 'Unsaved name');
        await tester.testTextInput.receiveAction(TextInputAction.done);
        FocusManager.instance.primaryFocus?.unfocus();
        await tester.pumpAndSettle();
        await tester.tap(tab(CaptainTab.support));
        await tester.pumpAndSettle();
        expect(find.text('Unsaved Changes'), findsOneWidget);
        await tester.tap(find.text('Cancel'));
        await tester.pumpAndSettle();
        expect(find.text('Unsaved name'), findsOneWidget);
        await tester.tap(tab(CaptainTab.support));
        await tester.pumpAndSettle();
        await tester.tap(find.text('Discard Changes'));
        await tester.pumpAndSettle();
        expect(find.text('Help & Support'), findsOneWidget);
        await tester.tap(tab(CaptainTab.profile));
        await tester.pumpAndSettle();
        expect(find.text('Unsaved name'), findsNothing);
      },
      () => MockClient((request) async {
        if (request.url.path.endsWith('/support/tickets')) return response([]);
        return response({
          'name': 'Test Captain',
          'city': 'Chennai',
          'phone': '9876543210',
        });
      }),
    );
  }, skip: !api.enabled);

  testWidgets('network error can retry into an expired session', (
    tester,
  ) async {
    api.token = 'profile-test';
    var requests = 0;
    await http.runWithClient(
      () async {
        await tester.pumpWidget(app);
        await tester.pumpAndSettle();
        expect(find.text('No internet connection'), findsOneWidget);
        expect(find.byType(TextFormField), findsNothing);
        await tester.ensureVisible(find.text('Try Again'));
        await tester.tap(find.text('Try Again'));
        await tester.pumpAndSettle();
        expect(find.text('Session expired'), findsOneWidget);
        expect(find.text('Sign In'), findsOneWidget);
        expect(api.token, isNull);
      },
      () => MockClient((_) async {
        if (++requests == 1) throw http.ClientException('offline');
        return response({'error': 'Session expired'}, 401);
      }),
    );
  }, skip: !api.enabled);
}
