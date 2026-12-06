import 'package:flutter/material.dart';
import 'core/app_palette.dart';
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
import 'features/earnings/earnings_screen.dart';
import 'features/wallet/wallet_screen.dart';
import 'features/history/history_screen.dart';
import 'features/notifications/notifications_screen.dart';
import 'features/support/support_screen.dart';
import 'features/safety/safety_screen.dart';
import 'features/profile/profile_screen.dart';
import 'features/settings/settings_screen.dart';
import 'features/settings/legal_info_screen.dart';
import 'features/errors/error_screen.dart';
import 'features/splash/splash_screen.dart';

class CaptainApp extends StatelessWidget {
  const CaptainApp({super.key, this.showSplash = true});
  final bool showSplash;
  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'MediRoute Captain',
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
    home: showSplash ? const SplashScreen() : const OnboardingScreen(),
    routes: {
      '/onboarding': (_) => const OnboardingScreen(),
      '/login': (_) => const LoginScreen(),
      '/registration': (_) => const RegistrationScreen(),
      '/kyc': (_) => const KycScreen(),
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
      '/earnings': (_) => const EarningsScreen(),
      '/wallet': (_) => const WalletScreen(),
      '/history': (_) => const HistoryScreen(),
      '/notifications': (_) => const NotificationsScreen(),
      '/support': (_) => const SupportScreen(),
      '/safety': (_) => const SafetyScreen(),
      '/profile': (_) => const ProfileScreen(),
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
  );
}
