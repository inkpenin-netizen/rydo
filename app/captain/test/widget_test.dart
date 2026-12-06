import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:captain/src/app.dart';
import 'package:captain/src/core/module_catalog.dart';
import 'package:captain/src/features/errors/error_screen.dart';

void main() {
  testWidgets('KYC and identity upload fit a small phone', (tester) async {
    tester.view.physicalSize = const Size(320, 642);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(const CaptainApp(showSplash: false));
    Navigator.of(tester.element(find.byType(Scaffold).first)).pushNamed('/kyc');
    await tester.pumpAndSettle();
    expect(find.text('Complete Your KYC'), findsOneWidget);
    expect(tester.takeException(), isNull);
    await tester.tap(find.text('Identity Proof'));
    await tester.pumpAndSettle();
    expect(find.text('Accepted Documents'), findsOneWidget);
    await tester.ensureVisible(find.text('Upload & Continue'));
    await tester.tap(find.text('Upload & Continue'));
    await tester.pumpAndSettle();
    expect(find.text('Please select a file to continue.'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
  testWidgets('video splash falls back to onboarding if playback fails', (
    tester,
  ) async {
    await tester.pumpWidget(const CaptainApp());
    expect(find.text('Skip'), findsOneWidget);
    await tester.pumpAndSettle();
    expect(find.text('Get Started'), findsOneWidget);
  });

  testWidgets('login validates phone and lets returning captains sign in', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(320, 642);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(const CaptainApp(showSplash: false));
    await tester.tap(find.text('Skip'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Send OTP'));
    await tester.tap(find.text('Send OTP'));
    await tester.pumpAndSettle();
    expect(find.text('Enter a valid mobile number'), findsOneWidget);
    await tester.ensureVisible(find.text('Login'));
    await tester.tap(find.text('Login'));
    await tester.pumpAndSettle();
    expect(find.text('Welcome Back'), findsOneWidget);
    await tester.enterText(find.byType(TextFormField), '9876543210');
    await tester.ensureVisible(find.text('Send OTP'));
    await tester.tap(find.text('Send OTP'));
    await tester.pumpAndSettle();
    expect(find.text('Verify your number'), findsOneWidget);
    await tester.enterText(find.byType(TextFormField), '123');
    await tester.ensureVisible(find.text('Verify & Continue'));
    await tester.tap(find.text('Verify & Continue'));
    await tester.pumpAndSettle();
    expect(find.text('Enter the 6-digit OTP'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
  testWidgets('onboarding fits a small phone and Skip opens login', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(320, 642);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(const CaptainApp(showSplash: false));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    await tester.tap(find.text('Skip'));
    await tester.pumpAndSettle();
    expect(find.text('Send OTP'), findsOneWidget);
  });
  testWidgets('error illustrations render on their routes', (tester) async {
    await tester.pumpWidget(const CaptainApp(showSplash: false));
    for (final kind in CaptainErrorKind.values) {
      final navigator = Navigator.of(
        tester.element(find.byType(Scaffold).first),
      );
      final path = switch (kind) {
        CaptainErrorKind.applicationCrash => 'application_crash',
        CaptainErrorKind.locationOff => 'location_off',
        CaptainErrorKind.network => 'network',
        CaptainErrorKind.permissionDenied => 'permission_denied',
        CaptainErrorKind.server => 'server',
        CaptainErrorKind.sessionExpired => 'session_expired',
      };
      navigator.pushNamed('/error/$path');
      await tester.pumpAndSettle();
      expect(find.text(kind.title), findsOneWidget);
      expect(
        find.byWidgetPredicate(
          (widget) =>
              widget is Image &&
              widget.image is AssetImage &&
              (widget.image as AssetImage).assetName == kind.image,
        ),
        findsOneWidget,
      );
      navigator.pop();
      await tester.pumpAndSettle();
    }
  });
  testWidgets('four onboarding pages lead to login', (tester) async {
    await tester.pumpWidget(const CaptainApp(showSplash: false));
    expect(find.text('Deliver Medicines\nSafely & On Time'), findsOneWidget);
    await tester.tap(find.text('Get Started'));
    await tester.pumpAndSettle();
    expect(find.text('Receive & Pick Up\nOrders Easily'), findsOneWidget);
    await tester.tap(find.text('Get Started'));
    await tester.pumpAndSettle();
    expect(find.text('Navigate & Deliver\nHassle-Free'), findsOneWidget);
    await tester.tap(find.text('Get Started'));
    await tester.pumpAndSettle();
    expect(find.text('Earn, Track & Grow'), findsOneWidget);
    await tester.tap(find.text('Get Started'));
    await tester.pumpAndSettle();
    expect(find.text('Send OTP'), findsOneWidget);
  });

  testWidgets('all Captain module routes render', (tester) async {
    await tester.pumpWidget(const CaptainApp(showSplash: false));
    for (final module in captainModules.skip(1)) {
      final navigator = Navigator.of(
        tester.element(find.byType(Scaffold).first),
      );
      navigator.pushNamed('/${module.id}');
      await tester.pumpAndSettle();
      expect(
        find.text(
          module.id == 'login'
              ? 'Send OTP'
              : module.id == 'registration'
              ? 'Create Your Account'
              : module.id == 'profile'
              ? 'My Profile'
              : module.id == 'dashboard'
              ? 'Home'
              : module.id == 'order_details'
              ? 'Delivery Task'
              : module.id == 'kyc'
              ? 'Complete Your KYC'
              : module.id == 'support'
              ? 'Help & Support'
              : module.title,
        ),
        findsWidgets,
      );
      navigator.pop();
      await tester.pumpAndSettle();
    }
  });

  testWidgets('profile, support, and legal pages are reachable', (
    tester,
  ) async {
    await tester.pumpWidget(const CaptainApp(showSplash: false));
    final navigator = Navigator.of(tester.element(find.byType(Scaffold).first));
    navigator.pushNamed('/profile');
    await tester.pumpAndSettle();
    expect(find.text('Full name'), findsOneWidget);
    expect(find.text('Change photo'), findsOneWidget);
    navigator.pushNamed('/settings');
    await tester.pumpAndSettle();
    expect(find.text('Delete account'), findsOneWidget);
    await tester.tap(find.text('Privacy policy'));
    await tester.pumpAndSettle();
    expect(find.text('Information stored'), findsOneWidget);
    navigator.pop();
    await tester.pumpAndSettle();
    await tester.tap(find.text('Disclaimer'));
    await tester.pumpAndSettle();
    expect(find.text('Medical and emergency use'), findsOneWidget);
    navigator.pushNamed('/support');
    await tester.pumpAndSettle();
    expect(find.text('Raise a ticket'), findsOneWidget);
  });

  testWidgets('demo navigation follows the delivery modules', (tester) async {
    await tester.pumpWidget(const CaptainApp(showSplash: false));
    for (var page = 0; page < 4; page++) {
      await tester.tap(find.text('Get Started'));
      await tester.pumpAndSettle();
    }
    await tester.enterText(find.byType(TextFormField), '9876543210');
    await tester.ensureVisible(find.text('Send OTP'));
    await tester.tap(find.text('Send OTP'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextFormField), '123456');
    await tester.ensureVisible(find.text('Verify & Continue'));
    await tester.tap(find.text('Verify & Continue'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextFormField).at(0), 'Test Captain');
    await tester.enterText(
      find.byType(TextFormField).at(1),
      'captain@example.com',
    );
    await tester.ensureVisible(find.byType(DropdownButtonFormField<String>));
    await tester.tap(find.byType(DropdownButtonFormField<String>));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Chennai').last);
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Continue'));
    await tester.tap(find.text('Continue'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Continue'));
    await tester.tap(find.text('Continue'));
    await tester.pumpAndSettle();
    for (var index = 4; index < moduleIndex('notifications'); index++) {
      if (index == moduleIndex('order_details')) {
        await tester.ensureVisible(find.text('Go to Pickup').last);
        await tester.tap(find.text('Go to Pickup').last);
        await tester.pumpAndSettle();
        continue;
      }
      if (index == moduleIndex('dashboard')) {
        await tester.ensureVisible(find.text('Available\nOrders'));
        await tester.tap(find.text('Available\nOrders'));
        await tester.pumpAndSettle();
        index++;
        continue;
      }
      final next = captainModules[index + 1];
      final link = find.text('Next: ${next.title}');
      await tester.dragUntilVisible(
        link,
        find.byType(ListView).last,
        const Offset(0, -180),
      );
      await tester.pumpAndSettle();
      await tester.tap(link);
      await tester.pumpAndSettle();
      expect(
        find.text(next.id == 'dashboard' ? 'Home' : next.id == 'order_details' ? 'Delivery Task' : next.title),
        findsWidgets,
      );
    }
  });
}
