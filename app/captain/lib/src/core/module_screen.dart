import 'package:flutter/material.dart';

import 'module_catalog.dart';

const captainBlue = Color(0xFF0866F5);
const captainNavy = Color(0xFF10183E);
const captainBackground = Color(0xFFF5F8FE);

class ModuleScreen extends StatefulWidget {
  const ModuleScreen({super.key, required this.id});

  final String id;

  @override
  State<ModuleScreen> createState() => _ModuleScreenState();
}

class _ModuleScreenState extends State<ModuleScreen> {
  bool online = false;
  bool checked = false;
  String selected = '';
  final phone = TextEditingController();
  final otp = TextEditingController();

  @override
  void dispose() {
    phone.dispose();
    otp.dispose();
    super.dispose();
  }

  void go(String id) => Navigator.of(context).pushNamed('/$id');

  void message(String text) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text)));

  @override
  Widget build(BuildContext context) {
    final module = moduleById(widget.id);
    return Scaffold(
      backgroundColor: captainBackground,
      appBar: AppBar(
        title: Text(
          module.title,
          style: const TextStyle(fontWeight: FontWeight.w700),
        ),
        backgroundColor: Colors.white,
        foregroundColor: captainNavy,
        actions: [
          IconButton(
            tooltip: 'All modules',
            onPressed: () => _showModules(context),
            icon: const Icon(Icons.apps_rounded),
          ),
        ],
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(18),
          children: _content(),
        ),
      ),
      bottomNavigationBar: widget.id == 'dashboard' ? _bottomNav() : null,
    );
  }

  List<Widget> _content() => switch (widget.id) {
    'login' => [
      _hero(
        Icons.phone_android,
        'Welcome Back',
        'Enter your mobile number to continue',
      ),
      _field('Mobile number', '98765 43210', phone, TextInputType.phone),
      _button('Send OTP', () => setState(() => selected = 'otp')),
      if (selected == 'otp') ...[
        _field('Enter OTP', '4 digit code', otp, TextInputType.number),
        _button('Verify & Continue', () => go('registration')),
      ],
    ],
    'registration' => [
      _hero(
        Icons.person_add_alt_1,
        'Create Your Account',
        'Basic details to get started',
      ),
      _field('Full name', 'Your name'),
      _field('Email', 'you@example.com'),
      _field('City', 'Your city'),
      _button('Continue', () => go('kyc')),
    ],
    'kyc' => [
      _hero(
        Icons.verified_user,
        'Complete KYC',
        'Verify your identity to start',
      ),
      _tile(
        'Identity proof',
        'Aadhaar / Voter ID',
        Icons.badge_outlined,
        onTap: () => message('Document upload coming soon'),
      ),
      _tile(
        'Driving licence',
        'Upload your licence',
        Icons.person_outline,
        onTap: () => message('Document upload coming soon'),
      ),
      _tile(
        'Vehicle RC',
        'Registration certificate',
        Icons.directions_car_outlined,
        onTap: () => message('Document upload coming soon'),
      ),
      _tile(
        'Selfie verification',
        'Capture and verify',
        Icons.camera_alt_outlined,
        onTap: () => message('Camera verification coming soon'),
      ),
      _button('Continue', () => go('vehicle')),
    ],
    'vehicle' => [
      _hero(Icons.two_wheeler, 'My Vehicle', 'Manage your delivery vehicle'),
      _card(
        Column(
          children: [
            const Icon(Icons.two_wheeler, size: 90, color: captainBlue),
            const Text(
              'TN 09 AB 4321',
              style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
            ),
            const Text('Honda Activa 6G'),
            const SizedBox(height: 8),
            _badge('Active', Colors.green),
          ],
        ),
      ),
      _tile('Vehicle details', 'Registration and model', Icons.info_outline),
      _tile('Documents', 'RC and insurance', Icons.folder_outlined),
      _tile(
        'Renewal alerts',
        'Stay up to date',
        Icons.notification_important_outlined,
      ),
      _button('Continue to Dashboard', () => go('dashboard')),
    ],
    'dashboard' => [
      _hero(
        Icons.waving_hand,
        'Good Morning, Captain!',
        'Your delivery overview',
      ),
      _tile(
        'Status',
        online ? 'Online' : 'Offline',
        Icons.circle,
        trailing: Switch(
          value: online,
          onChanged: (value) => setState(() => online = value),
        ),
      ),
      _summary('Today’s Summary', '12', 'Deliveries', '₹1,260', 'Earnings'),
      Row(
        children: [
          Expanded(
            child: _stat(
              'New Orders',
              '3',
              Icons.shopping_bag_outlined,
              () => go('order_request'),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: _stat(
              'In Progress',
              '1',
              Icons.inventory_2_outlined,
              () => go('order_details'),
            ),
          ),
        ],
      ),
      _section('Quick access'),
      _tile(
        'Go Online',
        'Manage availability',
        Icons.toggle_on_outlined,
        onTap: () => go('availability'),
      ),
      _tile(
        'Order history',
        'Past deliveries',
        Icons.history,
        onTap: () => go('history'),
      ),
    ],
    'availability' => [
      _hero(
        Icons.toggle_on_outlined,
        online ? 'You are Online' : 'Go Online',
        online
            ? 'You will receive nearby delivery orders.'
            : 'Start receiving delivery requests',
      ),
      _card(
        Switch.adaptive(
          value: online,
          onChanged: (value) => setState(() => online = value),
        ),
      ),
      _button(online ? 'View New Orders' : 'Go Online', () {
        if (online) {
          go('order_request');
        } else {
          setState(() => online = true);
        }
      }),
      if (online) _outline('Go Offline', () => setState(() => online = false)),
    ],
    'order_request' => [
      _hero(
        Icons.notifications_active,
        'New Delivery Request',
        'Accept to start this order',
      ),
      _summary(
        'Estimated earnings',
        '₹72',
        '2.4 km pickup',
        '6.8 km',
        'Delivery',
      ),
      _tile(
        'Pickup',
        'CityCare Pharmacy, Velachery',
        Icons.local_pharmacy_outlined,
      ),
      _tile('Drop off', 'Ananya R., Adyar', Icons.location_on_outlined),
      _button('Accept Order', () => go('order_details')),
      _outline('Reject', () => message('Order rejected')),
    ],
    'order_details' => [
      _orderHeader(),
      _tile(
        'Pickup',
        'CityCare Pharmacy, Velachery',
        Icons.local_pharmacy_outlined,
      ),
      _tile('Customer', 'Ananya R.', Icons.person_outline),
      _tile('Items', 'Medicines (3 items)', Icons.inventory_2_outlined),
      _tile('Payment', 'Prepaid', Icons.payments_outlined),
      _button('Navigate to Pickup', () => go('pickup_navigation')),
    ],
    'pickup_navigation' => [
      _map('To Pickup Location'),
      _tile(
        'CityCare Pharmacy',
        '2.4 km · 8 min',
        Icons.local_pharmacy_outlined,
      ),
      _button('Arrived at Pickup', () => go('pickup_verification')),
    ],
    'pickup_verification' => [
      _hero(
        Icons.qr_code_scanner,
        'Pickup Verification',
        'Scan shop QR or enter OTP',
      ),
      _card(const Icon(Icons.qr_code_2, size: 160, color: captainNavy)),
      _button('Scan QR Code', () => message('Scanner integration coming soon')),
      _field('Pickup OTP', 'Enter code', otp, TextInputType.number),
      _outline('Verify OTP', () => go('package_handover')),
    ],
    'package_handover' => [
      _hero(
        Icons.inventory_2_outlined,
        'Verify Pickup',
        'Confirm package from medical shop',
      ),
      _tile('Package count', '1 package', Icons.shopping_bag_outlined),
      _tile(
        'Seal intact',
        checked ? 'Yes' : 'Tap to confirm',
        Icons.verified_outlined,
        onTap: () => setState(() => checked = !checked),
      ),
      _tile(
        'Package photo',
        'Required',
        Icons.camera_alt_outlined,
        onTap: () => message('Camera integration coming soon'),
      ),
      _button('Confirm Pickup', () => go('delivery_navigation')),
    ],
    'delivery_navigation' => [
      _map('To Customer'),
      _tile('Ananya R.', '6.8 km · 18 min', Icons.location_on_outlined),
      _button('Arrived at Delivery', () => go('delivery_verification')),
    ],
    'delivery_verification' => [
      _hero(
        Icons.verified_user_outlined,
        'Confirm Delivery',
        'Verify with customer',
      ),
      _field('Customer OTP', '4 digit code', otp, TextInputType.number),
      const Center(
        child: Text('or', style: TextStyle(color: Colors.grey)),
      ),
      _card(
        const SizedBox(
          height: 100,
          child: Center(
            child: Text(
              'Customer signature',
              style: TextStyle(color: Colors.grey),
            ),
          ),
        ),
      ),
      _button('Complete Delivery', () => go('delivery_success')),
      _outline('Unable to Deliver', () => go('failed_delivery')),
    ],
    'delivery_success' => [
      _hero(Icons.check_circle, 'Delivery Completed!', '#ORD-98214'),
      _summary('Earned', '₹72', 'Distance', '6.8 km', 'Time 18 min'),
      _button('Back to Home', () => go('dashboard')),
    ],
    'failed_delivery' => [
      _hero(
        Icons.assignment_return_outlined,
        'Delivery Failed?',
        'Select a reason',
      ),
      for (final reason in [
        'Customer not available',
        'Incorrect address',
        'Customer rejected order',
        'Other',
      ])
        _tile(
          reason,
          '',
          selected == reason
              ? Icons.radio_button_checked
              : Icons.radio_button_unchecked,
          onTap: () => setState(() => selected = reason),
        ),
      _button(
        'Request Return',
        () => selected.isEmpty
            ? message('Select a reason first')
            : message('Return request recorded'),
      ),
    ],
    'earnings' => [
      _hero(Icons.currency_rupee, 'My Earnings', 'Today’s earnings'),
      _summary('Today', '₹1,260', 'Deliveries', '12', 'Completed'),
      _tile('Incentives', '₹180', Icons.stars_outlined),
      _tile('Deductions', '₹20', Icons.remove_circle_outline),
      _button('Wallet & Payout', () => go('wallet')),
    ],
    'wallet' => [
      _hero(Icons.account_balance_wallet_outlined, 'Wallet', 'Manage payouts'),
      _summary('Available balance', '₹5,240', 'Bank', '•••• 6789', 'Verified'),
      _button('Withdraw', () => message('Payout integration coming soon')),
      _outline('Payout History', () => message('No payouts yet')),
    ],
    'history' => [
      _hero(Icons.history, 'Order History', 'Recent deliveries'),
      _tile(
        '#ORD-98234 · Delivered',
        'Today, 10:24 AM · ₹72',
        Icons.check_circle_outline,
        onTap: () => go('order_details'),
      ),
      _tile(
        '#ORD-98205 · Delivered',
        'Today, 08:40 AM · ₹68',
        Icons.check_circle_outline,
        onTap: () => go('order_details'),
      ),
      _tile(
        '#ORD-98198 · Returned',
        'Yesterday, 06:40 PM',
        Icons.assignment_return_outlined,
        onTap: () => go('failed_delivery'),
      ),
    ],
    'notifications' => [
      _hero(Icons.notifications_none, 'Notifications', 'Recent updates'),
      _tile(
        'New Order Assigned',
        '#ORD-98214 · Just now',
        Icons.new_releases_outlined,
        onTap: () => go('order_request'),
      ),
      _tile(
        'KYC Approved',
        'Your account is now active',
        Icons.verified_outlined,
        onTap: () => go('kyc'),
      ),
      _tile(
        'Document Expiry',
        'Insurance expires in 10 days',
        Icons.warning_amber_outlined,
        onTap: () => go('vehicle'),
      ),
      _tile(
        'Payout Credited',
        '₹1,800 credited to your bank',
        Icons.account_balance_outlined,
        onTap: () => go('wallet'),
      ),
    ],
    'support' => [
      _hero(Icons.support_agent, 'Help & Support', 'How can we help?'),
      _tile(
        'FAQs',
        'Common questions',
        Icons.help_outline,
        onTap: () => message('FAQ content coming soon'),
      ),
      _tile(
        'Raise a Ticket',
        'Get support from our team',
        Icons.confirmation_number_outlined,
        onTap: () => message('Support ticket integration coming soon'),
      ),
      _tile(
        'My Tickets',
        'Track your requests',
        Icons.folder_outlined,
        onTap: () => message('No tickets yet'),
      ),
      _tile(
        'Contact Support',
        'Call or chat with us',
        Icons.phone_outlined,
        onTap: () => message('Contact details coming soon'),
      ),
    ],
    'safety' => [
      _hero(Icons.shield_outlined, 'Safety', 'Get help during a delivery'),
      _card(const Icon(Icons.sos, size: 116, color: Colors.red)),
      _button('SOS', () => message('SOS service integration coming soon')),
      _tile(
        'Share Live Location',
        'Keep trusted contacts informed',
        Icons.location_on_outlined,
      ),
      _tile(
        'Emergency Contacts',
        'Manage your contacts',
        Icons.contacts_outlined,
      ),
      _tile(
        'Report an Incident',
        'Tell us what happened',
        Icons.report_outlined,
      ),
    ],
    'profile' => [
      _hero(
        Icons.account_circle,
        'My Profile',
        'Suryaprakash S. · Captain ID: CPT1024',
      ),
      _tile('View / Edit Profile', 'Personal information', Icons.edit_outlined),
      _tile(
        'KYC Status',
        'Verified',
        Icons.verified_user_outlined,
        onTap: () => go('kyc'),
      ),
      _tile(
        'Vehicle Details',
        'TN 09 AB 4321',
        Icons.two_wheeler,
        onTap: () => go('vehicle'),
      ),
      _tile(
        'Bank Account',
        '•••• 6789',
        Icons.account_balance_outlined,
        onTap: () => go('wallet'),
      ),
    ],
    'settings' => [
      _hero(Icons.settings_outlined, 'Settings', 'App preferences'),
      _tile('Language', 'English', Icons.language_outlined),
      _tile(
        'Notifications',
        'Enabled',
        Icons.notifications_outlined,
        trailing: Switch(
          value: checked,
          onChanged: (value) => setState(() => checked = value),
        ),
      ),
      _tile('Navigation App', 'Google Maps', Icons.navigation_outlined),
      _tile('App Update', 'v1.0.0', Icons.system_update_outlined),
      _tile('Privacy & Terms', '', Icons.privacy_tip_outlined),
      _outline('Logout', () => go('login')),
    ],
    _ => [_hero(Icons.dashboard, 'Captain', 'Choose a module')],
  };

  Widget _hero(IconData icon, String title, String subtitle) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 24),
    child: Column(
      children: [
        CircleAvatar(
          radius: 38,
          backgroundColor: const Color(0xFFE8F1FF),
          child: Icon(icon, size: 40, color: captainBlue),
        ),
        const SizedBox(height: 16),
        Text(
          title,
          textAlign: TextAlign.center,
          style: const TextStyle(
            fontSize: 23,
            fontWeight: FontWeight.w800,
            color: captainNavy,
          ),
        ),
        const SizedBox(height: 6),
        Text(
          subtitle,
          textAlign: TextAlign.center,
          style: const TextStyle(fontSize: 14, color: Color(0xFF536181)),
        ),
      ],
    ),
  );

  Widget _card(Widget child) => Card(
    color: Colors.white,
    elevation: 0,
    margin: const EdgeInsets.only(bottom: 12),
    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
    child: Padding(padding: const EdgeInsets.all(20), child: child),
  );

  Widget _tile(
    String title,
    String subtitle,
    IconData icon, {
    VoidCallback? onTap,
    Widget? trailing,
  }) => _card(
    ListTile(
      contentPadding: EdgeInsets.zero,
      leading: CircleAvatar(
        backgroundColor: const Color(0xFFEAF2FF),
        child: Icon(icon, color: captainBlue),
      ),
      title: Text(
        title,
        style: const TextStyle(fontWeight: FontWeight.w700, color: captainNavy),
      ),
      subtitle: subtitle.isEmpty ? null : Text(subtitle),
      trailing:
          trailing ?? (onTap == null ? null : const Icon(Icons.chevron_right)),
      onTap: onTap,
    ),
  );

  Widget _field(
    String label,
    String hint, [
    TextEditingController? controller,
    TextInputType? type,
  ]) => Padding(
    padding: const EdgeInsets.only(bottom: 14),
    child: TextField(
      controller: controller,
      keyboardType: type,
      decoration: InputDecoration(
        labelText: label,
        hintText: hint,
        filled: true,
        fillColor: Colors.white,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide.none,
        ),
      ),
    ),
  );

  Widget _button(String label, VoidCallback onTap) => Padding(
    padding: const EdgeInsets.only(top: 10, bottom: 8),
    child: SizedBox(
      width: double.infinity,
      height: 52,
      child: FilledButton(
        onPressed: onTap,
        style: FilledButton.styleFrom(
          backgroundColor: captainBlue,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
          ),
        ),
        child: Text(label, style: const TextStyle(fontWeight: FontWeight.w700)),
      ),
    ),
  );

  Widget _outline(String label, VoidCallback onTap) => Padding(
    padding: const EdgeInsets.only(bottom: 8),
    child: SizedBox(
      width: double.infinity,
      height: 48,
      child: OutlinedButton(onPressed: onTap, child: Text(label)),
    ),
  );

  Widget _summary(
    String title,
    String value1,
    String label1,
    String value2,
    String label2,
  ) => Container(
    margin: const EdgeInsets.only(bottom: 14),
    padding: const EdgeInsets.all(20),
    decoration: BoxDecoration(
      gradient: const LinearGradient(
        colors: [Color(0xFF2386FF), Color(0xFF0756DC)],
      ),
      borderRadius: BorderRadius.circular(18),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title,
          style: const TextStyle(
            color: Colors.white,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 16),
        Row(
          children: [
            Expanded(child: _summaryValue(value1, label1)),
            Expanded(child: _summaryValue(value2, label2)),
          ],
        ),
      ],
    ),
  );

  Widget _summaryValue(String value, String label) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        value,
        style: const TextStyle(
          color: Colors.white,
          fontSize: 24,
          fontWeight: FontWeight.w800,
        ),
      ),
      Text(label, style: const TextStyle(color: Colors.white70)),
    ],
  );

  Widget _stat(String label, String value, IconData icon, VoidCallback onTap) =>
      InkWell(
        onTap: onTap,
        child: _card(
          Column(
            children: [
              Icon(icon, color: captainBlue),
              const SizedBox(height: 8),
              Text(label),
              Text(
                value,
                style: const TextStyle(
                  fontSize: 24,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
        ),
      );

  Widget _section(String title) => Padding(
    padding: const EdgeInsets.fromLTRB(2, 12, 2, 10),
    child: Text(
      title,
      style: const TextStyle(
        fontSize: 18,
        fontWeight: FontWeight.bold,
        color: captainNavy,
      ),
    ),
  );

  Widget _badge(String text, Color color) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
    decoration: BoxDecoration(
      color: color.withValues(alpha: .12),
      borderRadius: BorderRadius.circular(20),
    ),
    child: Text(
      text,
      style: TextStyle(color: color, fontWeight: FontWeight.bold),
    ),
  );

  Widget _orderHeader() => Column(
    children: [
      _hero(Icons.receipt_long, 'Order Details', '#ORD-98214'),
      Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          _badge('Pickup', Colors.green),
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 10),
            child: Icon(Icons.arrow_forward, size: 18),
          ),
          _badge('Deliver', captainBlue),
        ],
      ),
      const SizedBox(height: 20),
    ],
  );

  Widget _map(String label) => Container(
    height: 300,
    margin: const EdgeInsets.only(bottom: 16),
    decoration: BoxDecoration(
      color: const Color(0xFFE5F0F8),
      borderRadius: BorderRadius.circular(18),
    ),
    child: Stack(
      children: [
        for (var i = 0; i < 7; i++)
          Positioned(
            top: i * 46.0,
            left: 0,
            right: 0,
            child: Container(
              height: 8,
              color: Colors.white.withValues(alpha: .75),
            ),
          ),
        for (var i = 0; i < 5; i++)
          Positioned(
            left: i * 75.0,
            top: 0,
            bottom: 0,
            child: Container(
              width: 8,
              color: Colors.white.withValues(alpha: .75),
            ),
          ),
        const Center(child: Icon(Icons.route, color: captainBlue, size: 90)),
        Positioned(
          bottom: 15,
          left: 15,
          right: 15,
          child: _card(
            Text(label, style: const TextStyle(fontWeight: FontWeight.bold)),
          ),
        ),
      ],
    ),
  );

  Widget _bottomNav() => NavigationBar(
    selectedIndex: 0,
    onDestinationSelected: (index) =>
        go(['dashboard', 'history', 'wallet', 'support', 'profile'][index]),
    destinations: const [
      NavigationDestination(icon: Icon(Icons.home_outlined), label: 'Home'),
      NavigationDestination(
        icon: Icon(Icons.list_alt_outlined),
        label: 'Orders',
      ),
      NavigationDestination(
        icon: Icon(Icons.account_balance_wallet_outlined),
        label: 'Wallet',
      ),
      NavigationDestination(icon: Icon(Icons.help_outline), label: 'Help'),
      NavigationDestination(icon: Icon(Icons.person_outline), label: 'Profile'),
    ],
  );

  void _showModules(BuildContext context) => showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    builder: (sheetContext) => SafeArea(
      child: SizedBox(
        height: MediaQuery.sizeOf(context).height * .75,
        child: Column(
          children: [
            const Padding(
              padding: EdgeInsets.all(18),
              child: Text(
                'Captain Modules',
                style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
              ),
            ),
            Expanded(
              child: ListView.builder(
                itemCount: captainModules.length,
                itemBuilder: (context, index) {
                  final module = captainModules[index];
                  return ListTile(
                    leading: Icon(module.icon, color: captainBlue),
                    title: Text('${index + 1}. ${module.title}'),
                    onTap: () {
                      Navigator.pop(sheetContext);
                      go(module.id);
                    },
                  );
                },
              ),
            ),
          ],
        ),
      ),
    ),
  );
}
