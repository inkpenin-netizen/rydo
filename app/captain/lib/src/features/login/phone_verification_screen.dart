import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/app_palette.dart';
import '../../core/captain_api.dart';
import '../../core/captain_locale.dart';
import '../../core/widgets/welcome_layout.dart';

class PhoneVerificationScreen extends StatefulWidget {
  const PhoneVerificationScreen({super.key});

  @override
  State<PhoneVerificationScreen> createState() =>
      _PhoneVerificationScreenState();
}

class _PhoneVerificationScreenState extends State<PhoneVerificationScreen> {
  final _phone = TextEditingController();
  final _otp = TextEditingController();
  final _form = GlobalKey<FormState>();
  bool _sent = false;
  bool _busy = false;
  String? _developmentCode;
  String? _error;

  @override
  void dispose() {
    _phone.dispose();
    _otp.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_busy || !_form.currentState!.validate()) return;
    FocusScope.of(context).unfocus();
    setState(() {
      _busy = true;
      _error = null;
    });
    final phone = _phone.text.replaceAll(' ', '');
    try {
      if (!_sent) {
        final code = await CaptainApi.instance.sendOtp(phone);
        if (mounted) {
          setState(() {
            _sent = true;
            _developmentCode = code;
          });
        }
      } else {
        await CaptainApi.instance.verifyOtp(
          phone,
          _otp.text.trim(),
          existingOnly: true,
        );
        if (mounted) {
          Navigator.of(context).pushReplacementNamed('/existing-credentials');
        }
      }
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => WelcomeLayout(
    children: [
      const WelcomeTitle('Verify your number'),
      const Padding(
        padding: EdgeInsets.only(bottom: 12),
        child: Text(
          'By requesting a code, you agree to phone verification by Google Firebase. SMS rates may apply.',
          style: TextStyle(fontSize: 12),
        ),
      ),
      AutofillGroup(
        child: Form(
          key: _form,
          child: Column(
            children: [
              TextFormField(
                controller: _phone,
                enabled: !_busy,
                readOnly: _sent,
                keyboardType: TextInputType.phone,
                autofillHints: const [AutofillHints.telephoneNumber],
                inputFormatters: [
                  FilteringTextInputFormatter.allow(RegExp(r'[0-9+ ]')),
                  LengthLimitingTextInputFormatter(18),
                ],
                validator: (value) =>
                    RegExp(
                      r'^\+?[0-9]{10,15}$',
                    ).hasMatch((value ?? '').replaceAll(' ', ''))
                    ? null
                    : context.tr('Enter a valid mobile number'),
                onFieldSubmitted: (_) => _submit(),
                decoration: welcomeInput(
                  context,
                  'Enter your mobile number',
                  'Mobile number',
                ),
              ),
              if (_sent) ...[
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        _developmentCode == null
                            ? context.tr('OTP sent!')
                            : context.tr('Development OTP: {code}', {
                                'code': _developmentCode!,
                              }),
                        style: const TextStyle(color: AppPalette.navy),
                      ),
                    ),
                    TextButton(
                      onPressed: _busy
                          ? null
                          : () => setState(() {
                              _sent = false;
                              _otp.clear();
                              _developmentCode = null;
                              _error = null;
                            }),
                      child: Text(context.tr('Change number')),
                    ),
                  ],
                ),
                TextFormField(
                  controller: _otp,
                  enabled: !_busy,
                  keyboardType: TextInputType.number,
                  autofillHints: const [AutofillHints.oneTimeCode],
                  inputFormatters: [
                    FilteringTextInputFormatter.digitsOnly,
                    LengthLimitingTextInputFormatter(6),
                  ],
                  validator: (value) => RegExp(r'^\d{6}$').hasMatch(value ?? '')
                      ? null
                      : context.tr('Enter the 6-digit OTP'),
                  onFieldSubmitted: (_) => _submit(),
                  decoration: welcomeInput(
                    context,
                    'Enter OTP',
                    'One Time Password',
                  ),
                ),
              ],
              if (_error != null)
                Padding(
                  padding: const EdgeInsets.only(top: 12),
                  child: Text(
                    context.tr(_error!),
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      color: Theme.of(context).colorScheme.error,
                    ),
                  ),
                ),
              const SizedBox(height: 34),
              WelcomeButton(
                _sent ? 'Next' : 'Send OTP',
                onPressed: _submit,
                busy: _busy,
              ),
            ],
          ),
        ),
      ),
    ],
  );
}
