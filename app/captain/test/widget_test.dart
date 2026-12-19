import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:captain/src/app.dart';
import 'package:captain/src/core/captain_api.dart';
import 'package:captain/src/core/module_catalog.dart';
import 'package:captain/src/core/captain_tabs.dart';
import 'package:captain/src/features/errors/error_screen.dart';

void main() {
  FlutterSecureStorage.setMockInitialValues({});
  testWidgets('KYC and identity upload fit a small phone', (tester) async {
    tester.view.physicalSize = const Size(320, 642);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(const CaptainApp(showSplash: false));
    Navigator.of(tester.element(find.byType(Scaffold).first)).pushNamed('/kyc');
    await tester.pumpAndSettle();
    expect(find.text('Document Verification'), findsOneWidget);
    expect(tester.takeException(), isNull);
    await tester.tap(find.text('Identity Proof'));
    await tester.pumpAndSettle();
    expect(find.text('Aadhaar Card'), findsOneWidget);
    expect(find.text('Upload here'), findsOneWidget);
    await tester.ensureVisible(find.text('Continue'));
    await tester.tap(find.text('Continue'));
    await tester.pumpAndSettle();
    expect(find.text('Please select a file to continue.'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
  testWidgets('video splash falls back to onboarding if playback fails', (
    tester,
  ) async {
    await tester.pumpWidget(const CaptainApp());
    expect(find.text('Loading...'), findsOneWidget);
    await tester.pump(const Duration(seconds: 31));
    await tester.pumpAndSettle();
    expect(find.text('Get Started'), findsOneWidget);
  });

  for (final identifier in ['rider.name', '98765 43210']) {
    testWidgets(
      'login requires a password for $identifier',
      (tester) async {
        tester.view.physicalSize = const Size(320, 642);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.resetPhysicalSize);
        addTearDown(tester.view.resetDevicePixelRatio);
        await tester.pumpWidget(const CaptainApp(showSplash: false));
        await _tap(tester, 'Skip');
        await _tap(tester, 'Login');
        await _tap(tester, 'Continue');
        expect(find.text('Enter your credentials'), findsOneWidget);
        await _tap(tester, 'Continue');
        expect(
          find.text('Enter a valid username or phone number.'),
          findsOneWidget,
        );
        await tester.enterText(find.byType(TextFormField).first, identifier);
        await _tap(tester, 'Continue');
        expect(find.text('Enter your password.'), findsOneWidget);
        final password = find.byType(EditableText).last;
        expect(tester.widget<EditableText>(password).obscureText, isTrue);
        await tester.ensureVisible(find.byTooltip('Show password'));
        await tester.tap(find.byTooltip('Show password'));
        await tester.pumpAndSettle();
        expect(tester.widget<EditableText>(password).obscureText, isFalse);
        await tester.enterText(
          find.byType(TextFormField).last,
          'test-password',
        );
        await _tap(tester, 'Continue');
        expect(find.byKey(const ValueKey(CaptainTab.home)), findsOneWidget);
        expect(tester.takeException(), isNull);
      },
      skip: CaptainApi.instance.enabled,
    );
  }

  testWidgets('onboarding fits a small phone and Skip opens welcome', (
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
    expect(find.text('Sign Up'), findsOneWidget);
  });
  testWidgets('language applies on Continue across Captain routes', (
    tester,
  ) async {
    await tester.pumpWidget(const CaptainApp(showSplash: false));
    await _tap(tester, 'Skip');
    await _tap(tester, 'Login');
    await _tap(tester, 'தமிழ்');
    expect(find.text('Choose your language'), findsOneWidget);
    await _tap(tester, 'Continue');
    final scaffold = tester.element(find.byType(Scaffold).first);
    expect(Localizations.localeOf(scaffold), const Locale('ta'));
    expect(find.text('Enter your credentials'), findsNothing);
    Navigator.of(scaffold).pushNamed('/settings');
    await tester.pumpAndSettle();
    await _tap(tester, 'மொழி');
    await _tap(tester, 'हिंदी');
    await _tap(tester, 'தொடரவும்');
    expect(Localizations.localeOf(tester.element(find.byType(Scaffold).last)), const Locale('hi'));
    await tester.drag(find.byType(ListView).last, const Offset(0, 600));
    await tester.pumpAndSettle();
    expect(find.text('सेटिंग्स'), findsOneWidget);
    expect(tester.takeException(), isNull);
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
  testWidgets('onboarding advances after 1200 ms and loops to page one', (
    tester,
  ) async {
    await tester.pumpWidget(const CaptainApp(showSplash: false));
    await tester.pump(const Duration(milliseconds: 1199));
    expect(find.text('Deliver with Confidence'), findsOneWidget);
    await tester.pump(const Duration(milliseconds: 1));
    await tester.pumpAndSettle();
    expect(find.text('Faster Routes, Zero Guesswork'), findsOneWidget);
    await tester.pump(const Duration(milliseconds: 1200));
    await tester.pumpAndSettle();
    expect(find.text('Drive More, Earn More'), findsOneWidget);
    await tester.pump(const Duration(milliseconds: 1199));
    expect(find.text('Drive More, Earn More'), findsOneWidget);
    await tester.pump(const Duration(milliseconds: 1));
    await tester.pumpAndSettle();
    expect(find.text('Deliver with Confidence'), findsOneWidget);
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
        module.id == 'dashboard'
            ? find.byKey(const ValueKey(CaptainTab.home))
            : find.text(
                module.id == 'pickup_navigation'
                    ? 'Navigating to Pickup'
                    : module.id == 'delivery_navigation'
                    ? 'Navigating to Delivery'
                    : module.id == 'package_handover'
                    ? 'Pickup Verification'
                    : module.id == 'login'
                    ? 'Enter your credentials'
                    : module.id == 'registration'
                    ? 'Enter your details'
                    : module.id == 'profile'
                    ? 'My Profile'
                    : module.id == 'order_details'
                    ? 'Delivery Task'
                    : module.id == 'kyc'
                    ? 'Document Verification'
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
    expect(find.text('Sign in to view and edit your profile.'), findsOneWidget);
    expect(find.byTooltip('Change photo'), findsOneWidget);
    navigator.pushNamed('/settings');
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(
      find.text('Delete account'),
      150,
      scrollable: find.byType(Scrollable).last,
    );
    expect(find.text('Delete account'), findsOneWidget);
    await tester.scrollUntilVisible(
      find.text('Privacy policy'),
      -150,
      scrollable: find.byType(Scrollable).last,
    );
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
    await tester.scrollUntilVisible(find.text('Raise a Ticket'), 100);
    expect(find.text('Raise a Ticket'), findsOneWidget);
  });

  testWidgets(
    'demo registration reaches dashboard and empty orders',
    (tester) async {
      await tester.pumpWidget(const CaptainApp(showSplash: false));
      // Get Started also responds while the carousel is animating.
      await tester.pump(const Duration(milliseconds: 1200));
      await tester.pump(const Duration(milliseconds: 80));
      await _tap(tester, 'Get Started');
      await _tap(tester, 'Sign Up');
      await _tap(tester, 'Continue');
      await tester.enterText(find.byType(TextFormField).at(0), 'Test Captain');
      await tester.enterText(
        find.byType(TextFormField).at(1),
        'captain@example.com',
      );
      await tester.enterText(find.byType(TextFormField).at(2), '9876543210');
      expect(find.text('Send OTP'), findsNothing);
      await tester.enterText(find.byType(TextFormField).at(3), 'test.rider');
      await tester.enterText(find.byType(TextFormField).at(4), 'test-password');
      await tester.ensureVisible(find.byType(DropdownButtonFormField<String>));
      await tester.tap(find.byType(DropdownButtonFormField<String>));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Chennai').last);
      await tester.pumpAndSettle();
      await _tap(tester, 'Continue');
      expect(find.text('Document Verification'), findsOneWidget);
      await tester.ensureVisible(find.text('Verify & Continue'));
      await tester.tap(find.text('Verify & Continue'));
      await tester.pumpAndSettle();
      expect(find.text('Vehicle Management'), findsOneWidget);
      await tester.scrollUntilVisible(find.text('Next: Dashboard'), 150);
      await tester.tap(find.text('Next: Dashboard'));
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey(CaptainTab.home)), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey(CaptainTab.orders)));
      await tester.pumpAndSettle();
      expect(find.text('Available Package Orders (0)'), findsOneWidget);
      expect(find.text('Pick Order'), findsNothing);
      expect(tester.takeException(), isNull);
    },
    skip: CaptainApi.instance.enabled,
  );
}

Future<void> _tap(WidgetTester tester, String text) async {
  final target = find.text(text);
  await tester.ensureVisible(target);
  await tester.tap(target);
  await tester.pumpAndSettle();
}
