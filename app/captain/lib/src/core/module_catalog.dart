import 'package:flutter/material.dart';

class CaptainModule {
  const CaptainModule(this.id, this.title, this.icon);

  final String id;
  final String title;
  final IconData icon;
}

const captainModules = <CaptainModule>[
  CaptainModule('onboarding', 'Onboarding', Icons.delivery_dining),
  CaptainModule('login', 'Login / OTP', Icons.phone_android),
  CaptainModule('registration', 'Registration', Icons.person_add_alt_1),
  CaptainModule('kyc', 'KYC Verification', Icons.verified_user_outlined),
  CaptainModule('vehicle', 'Vehicle Management', Icons.two_wheeler),
  CaptainModule('dashboard', 'Dashboard', Icons.dashboard_outlined),
  CaptainModule('availability', 'Availability', Icons.toggle_on_outlined),
  CaptainModule(
    'order_request',
    'Order Request',
    Icons.notifications_active_outlined,
  ),
  CaptainModule('order_details', 'Order Details', Icons.receipt_long_outlined),
  CaptainModule('pickup_navigation', 'Pickup Navigation', Icons.map_outlined),
  CaptainModule(
    'pickup_verification',
    'Pickup Verification',
    Icons.qr_code_scanner,
  ),
  CaptainModule(
    'package_handover',
    'Package Handover',
    Icons.inventory_2_outlined,
  ),
  CaptainModule(
    'delivery_navigation',
    'Delivery Navigation',
    Icons.route_outlined,
  ),
  CaptainModule(
    'delivery_verification',
    'Delivery Verification',
    Icons.pin_outlined,
  ),
  CaptainModule(
    'delivery_success',
    'Delivery Success',
    Icons.check_circle_outline,
  ),
  CaptainModule(
    'failed_delivery',
    'Failed Delivery / Return',
    Icons.assignment_return_outlined,
  ),
  CaptainModule('earnings', 'Earnings', Icons.currency_rupee),
  CaptainModule(
    'wallet',
    'Wallet & Payout',
    Icons.account_balance_wallet_outlined,
  ),
  CaptainModule('history', 'Order History', Icons.history),
  CaptainModule('notifications', 'Notifications', Icons.notifications_none),
  CaptainModule('support', 'Help & Support', Icons.support_agent),
  CaptainModule('safety', 'Safety & SOS', Icons.sos),
  CaptainModule('profile', 'Profile', Icons.person_outline),
  CaptainModule('settings', 'Settings', Icons.settings_outlined),
];

CaptainModule moduleById(String id) =>
    captainModules.firstWhere((module) => module.id == id);

int moduleIndex(String id) =>
    captainModules.indexWhere((module) => module.id == id);

CaptainModule? previousModule(String id) {
  final index = moduleIndex(id);
  return index > 0 ? captainModules[index - 1] : null;
}

CaptainModule? nextModule(String id) {
  final index = moduleIndex(id);
  return index >= 0 && index < captainModules.length - 1
      ? captainModules[index + 1]
      : null;
}
