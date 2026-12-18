import 'core/order_offer_host.dart';
import 'core/captain_api.dart';
import 'core/push_notifications.dart';
import 'core/widgets/location_access_gate.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'core/captain_locale.dart';
import 'core/captain_tabs.dart';
import 'features/login/language_screen.dart';
import 'core/app_palette.dart';
import 'core/widgets/welcome_layout.dart';
import 'features/onboarding/onboarding_screen.dart';
import 'features/login/login_screen.dart';
import 'features/registration/registration_screen.dart';
import 'features/kyc/kyc_screen.dart';
import 'features/vehicle/vehicle_screen.dart';
import 'features/dashboard/dashboard_screen.dart';
import 'features/availability/availability_screen.dart';
import 'features/order_request/order_request_screen.dart';
import 'features/order_details/order_details_screen.dart';
import 'features/pickup_navigation/pickup_navigation_screen.dart';
import 'features/pickup_verification/pickup_verification_screen.dart';
import 'features/package_handover/package_handover_screen.dart';
import 'features/delivery_navigation/delivery_navigation_screen.dart';
import 'features/delivery_verification/delivery_verification_screen.dart';
import 'features/delivery_success/delivery_success_screen.dart';
import 'features/failed_delivery/failed_delivery_screen.dart';
import 'features/wallet/wallet_screen.dart';
import 'features/history/history_screen.dart';
import 'features/notifications/notifications_screen.dart';
import 'features/safety/safety_screen.dart';
import 'features/settings/settings_screen.dart';
import 'features/settings/legal_info_screen.dart';
import 'features/errors/error_screen.dart';
import 'features/splash/splash_screen.dart';

class CaptainApp extends StatefulWidget {
  const CaptainApp({super.key, this.showSplash = true});
  final bool showSplash;
  @override
  State<CaptainApp> createState() => _CaptainAppState();
}

class _CaptainAppState extends State<CaptainApp> {
  final _navigatorKey = GlobalKey<NavigatorState>();
  final _messengerKey = GlobalKey<ScaffoldMessengerState>();
  final _locale = ValueNotifier(const Locale('en'));

  @override
  void initState() {
    super.initState();
    PushNotifications.instance.start(_navigatorKey, _messengerKey);
  }

  @override
  void dispose() {
    _locale.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => CaptainLocale(
    notifier: _locale,
    child: ValueListenableBuilder(
      valueListenable: _locale,
      builder: (context, locale, child) => MaterialApp(
        navigatorKey: _navigatorKey,
        scaffoldMessengerKey: _messengerKey,
        builder: (context, child) => LocationAccessGate(
          sessionToken: () => CaptainApi.instance.token,
          onBlocked: CaptainApi.instance.pauseForLocation,
          child: OrderOfferHost(navigatorKey: _navigatorKey, child: child!),
        ),
        locale: locale,
        supportedLocales: captainLanguages.keys,
        localizationsDelegates: GlobalMaterialLocalizations.delegates,
        title: 'MediRoute Rider',
        debugShowCheckedModeBanner: false,
        theme: ThemeData(
          colorScheme: ColorScheme.fromSeed(
            seedColor: AppPalette.cyan,
            primary: AppPalette.navy,
            secondary: AppPalette.mint,
            surface: AppPalette.white,
            onSurface: AppPalette.ink,
          ),
          scaffoldBackgroundColor: AppPalette.surface,
          appBarTheme: const AppBarTheme(
            backgroundColor: AppPalette.white,
            foregroundColor: AppPalette.ink,
          ),
          useMaterial3: true,
        ),
        home: widget.showSplash
            ? const SplashScreen()
            : const OnboardingScreen(),
        initialRoute: '/',
        onGenerateRoute: (settings) {
          final WidgetBuilder? builder = switch (settings.name) {
            '/welcome' => (_) => const WelcomeScreen(),
            '/language' => (_) => const LanguageScreen(),
            '/new-rider' ||
            '/registration' => (_) => const RegistrationScreen(),
            '/verify-existing-phone' => (_) => const LoginScreen(),
            '/new-credentials' => (_) => const LoginScreen(
              setupDestination: '/kyc',
            ),
            '/existing-credentials' => (_) => const LoginScreen(
              setupDestination: '/dashboard',
            ),
            '/login' => (_) => const LoginScreen(),
            '/kyc' => (_) => const KycScreen(),
            _ => null,
          };
          return builder == null
              ? null
              : welcomeRoute<void>(builder: builder, settings: settings);
        },
        routes: {
          '/onboarding': (_) => const OnboardingScreen(),
          '/vehicle': (_) => const VehicleScreen(),
          '/dashboard': (_) => const DashboardScreen(),
          '/availability': (_) => const AvailabilityScreen(),
          '/order_request': (_) => const OrderRequestScreen(),
          '/order_details': (_) => const OrderDetailsScreen(),
          '/pickup_navigation': (_) => const PickupNavigationScreen(),
          '/pickup_verification': (_) => const PickupVerificationScreen(),
          '/package_handover': (_) => const PackageHandoverScreen(),
          '/delivery_navigation': (_) => const DeliveryNavigationScreen(),
          '/delivery_verification': (_) => const DeliveryVerificationScreen(),
          '/delivery_success': (_) => const DeliverySuccessScreen(),
          '/failed_delivery': (_) => const FailedDeliveryScreen(),
          '/earnings': (_) => const WalletScreen(),
          '/wallet': (_) => const WalletScreen(),
          '/history': (_) => const HistoryScreen(),
          '/notifications': (_) => const NotificationsScreen(),
          '/support': (_) => const CaptainTabs(initialTab: CaptainTab.support),
          '/safety': (_) => const SafetyScreen(),
          '/profile': (_) => const CaptainTabs(initialTab: CaptainTab.profile),
          '/settings': (_) => const SettingsScreen(),
          '/privacy': (_) => const LegalInfoScreen(disclaimer: false),
          '/disclaimer': (_) => const LegalInfoScreen(disclaimer: true),
          '/error/network': (_) =>
              const CaptainErrorScreen(kind: CaptainErrorKind.network),
          '/error/server': (_) =>
              const CaptainErrorScreen(kind: CaptainErrorKind.server),
          '/error/session_expired': (_) =>
              const CaptainErrorScreen(kind: CaptainErrorKind.sessionExpired),
          '/error/location_off': (_) =>
              const CaptainErrorScreen(kind: CaptainErrorKind.locationOff),
          '/error/permission_denied': (_) =>
              const CaptainErrorScreen(kind: CaptainErrorKind.permissionDenied),
          '/error/application_crash': (_) =>
              const CaptainErrorScreen(kind: CaptainErrorKind.applicationCrash),
        },
      ),
    ),
  );
}
