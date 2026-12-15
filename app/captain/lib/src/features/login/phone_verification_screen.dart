import 'package:flutter/material.dart';
import 'login_screen.dart';

// Compatibility for callers of the former phone verification screen.
class PhoneVerificationScreen extends StatelessWidget {
  const PhoneVerificationScreen({super.key});
  @override
  Widget build(BuildContext context) => const LoginScreen();
}
