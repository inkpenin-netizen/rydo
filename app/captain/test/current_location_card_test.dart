import 'package:captain/src/core/widgets/current_location_card.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  const channel = MethodChannel('flutter.baseflow.com/geolocator');
  TestWidgetsFlutterBinding.ensureInitialized();

  tearDown(() {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(channel, null);
  });

  testWidgets('requests location only on tap and handles disabled GPS', (
    tester,
  ) async {
    var calls = 0;
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(channel, (call) async {
          calls++;
          if (call.method == 'isLocationServiceEnabled') return false;
          return null;
        });
    await tester.pumpWidget(
      const MaterialApp(home: Scaffold(body: CurrentLocationCard())),
    );
    expect(calls, 0);
    await tester.tap(find.byTooltip('Refresh location'));
    await tester.pumpAndSettle();
    expect(
      find.text('Turn on device location, then try again.'),
      findsOneWidget,
    );
    expect(find.text('Open settings'), findsOneWidget);
  });

  testWidgets('permanently denied permission offers settings', (tester) async {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(channel, (call) async {
          if (call.method == 'isLocationServiceEnabled') return true;
          if (call.method == 'checkPermission') return 1;
          return null;
        });
    await tester.pumpWidget(
      const MaterialApp(home: Scaffold(body: CurrentLocationCard())),
    );
    await tester.tap(find.byTooltip('Refresh location'));
    await tester.pumpAndSettle();
    expect(
      find.text('Allow location access in app settings, then try again.'),
      findsOneWidget,
    );
  });
}

