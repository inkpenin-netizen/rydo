import 'package:captain/src/core/widgets/location_access_gate.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  const channel = MethodChannel('flutter.baseflow.com/geolocator');
  var enabled = true, permission = 2, requests = 0, pauses = 0, settings = 0;
  String? session;
  setUp(() {
    enabled = true;
    permission = 2;
    requests = 0;
    pauses = 0;
    settings = 0;
    session = 'captain';
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(channel, (call) async {
          switch (call.method) {
            case 'isLocationServiceEnabled':
              return enabled;
            case 'checkPermission':
              return permission;
            case 'requestPermission':
              requests++;
              return permission;
            case 'openLocationSettings':
            case 'openAppSettings':
              settings++;
              return true;
          }
          return null;
        });
  });
  tearDown(
    () => TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(channel, null),
  );
  Widget app() => MaterialApp(
    home: LocationAccessGate(
      sessionToken: () => session,
      onBlocked: () async {
        pauses++;
      },
      child: const Scaffold(body: Text('Captain home')),
    ),
  );

  testWidgets(
    'GPS off blocks work, opens settings, and resumes after access is restored',
    (tester) async {
      await tester.pumpWidget(app());
      await tester.pumpAndSettle();
      expect(find.text('Location is required'), findsNothing);
      enabled = false;
      await tester.pump(const Duration(seconds: 2));
      await tester.pumpAndSettle();
      expect(find.text('Location is required'), findsOneWidget);
      expect(pauses, 1);
      await tester.tap(find.text('Open settings'));
      await tester.pumpAndSettle();
      expect(settings, 1);
      enabled = true;
      await tester.tap(find.text('Allow location / Retry'));
      await tester.pumpAndSettle();
      expect(find.text('Location is required'), findsNothing);
      expect(pauses, 1);
      await tester.pumpWidget(const SizedBox.shrink());
    },
  );

  testWidgets(
    'entry requests once; denial remains blocked without repeated prompts',
    (tester) async {
      permission = 0;
      await tester.pumpWidget(app());
      await tester.pumpAndSettle();
      expect(requests, 1);
      expect(pauses, 1);
      await tester.pump(const Duration(seconds: 4));
      await tester.pumpAndSettle();
      expect(requests, 1);
      expect(pauses, 1);
      expect(find.text('Location is required'), findsOneWidget);
      permission = 1;
      await tester.tap(find.text('Allow location / Retry'));
      await tester.pumpAndSettle();
      expect(requests, 1);
      await tester.tap(find.text('Open settings'));
      await tester.pumpAndSettle();
      expect(settings, 1);
      await tester.pumpWidget(const SizedBox.shrink());
    },
  );

  testWidgets(
    'signed-out welcome does not request location; login activates gate',
    (tester) async {
      session = null;
      permission = 0;
      await tester.pumpWidget(app());
      await tester.pumpAndSettle();
      expect(requests, 0);
      expect(pauses, 0);
      session = 'new-session';
      await tester.pump(const Duration(seconds: 2));
      await tester.pumpAndSettle();
      expect(requests, 1);
      expect(find.text('Location is required'), findsOneWidget);
      await tester.pumpWidget(const SizedBox.shrink());
    },
  );
}
