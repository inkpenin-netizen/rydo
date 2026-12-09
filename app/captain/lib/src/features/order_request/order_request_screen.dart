import 'package:flutter/material.dart';
import '../../core/captain_tabs.dart';

class OrderRequestScreen extends StatelessWidget {
  const OrderRequestScreen({super.key});

  @override
  Widget build(BuildContext context) =>
      const CaptainTabs(initialTab: CaptainTab.orders);
}
