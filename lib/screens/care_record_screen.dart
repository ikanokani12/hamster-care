import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../models/care_record.dart';
import '../services/firestore_service.dart';
import '../services/auth_service.dart';
import 'package:uuid/uuid.dart';

class CareRecordScreen extends StatefulWidget {
  const CareRecordScreen({super.key});
  @override
  State<CareRecordScreen> createState() => _CareRecordScreenState();
}

class _CareRecordScreenState extends State<CareRecordScreen> {
  final _fs = FirestoreService();
  List<CareRecord> _records = [];
  bool _loading = true;
  String? _hamsterId;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final h = await _fs.getHamster();
    if (h == null) { setState(() => _loading = false); return; }
    _hamsterId = h.id;
    final records = await _fs.getCareHistory(h.id);
    setState(() {
      _records = records;
      _loading = false;
    });
  }

  Future<void> _addWeight() async {
    if (_hamsterId == null) return;
    final h = await _fs.getHamster();
    if (h == null) return;
    final c = TextEditingController(text: h.latestWeight?.toString() ?? '');
    final result = await showDialog<String>(
      context: context,
      builder: (_) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: const Text('体重を記録'),
        content: TextField(
          controller: c,
          keyboardType: const TextInputType.numberWithOptions(decimal: true),
          decoration: InputDecoration(
            suffixText: 'g',
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
          ),
          autofocus: true,
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('キャンセル')),
          TextButton(onPressed: () => Navigator.pop(context, c.text), child: const Text('保存')),
        ],
      ),
    );
    if (result == null || result.isEmpty) return;
    final weight = double.tryParse(result);
    if (weight == null) return;

    h.latestWeight = weight;
    h.latestWeightDate = DateTime.now();
    await _fs.saveHamster(h);

    // Also add to today's record
    final now = DateTime.now();
    final dk = '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
    var today = await _fs.getCareByDate(h.id, dk);
    today ??= CareRecord(id: const Uuid().v4(), date: now);
    today.weight = weight;
    await _fs.saveCare(h.id, today);

    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('体重 ${weight}g を記録しました')),
      );
      _load();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF5EFE6),
      appBar: AppBar(
        title: const Text('ケア記録'),
        backgroundColor: const Color(0xFFF5EFE6),
        elevation: 0,
        actions: [
          IconButton(
            icon: const Icon(Icons.monitor_weight_outlined),
            onPressed: _addWeight,
            tooltip: '体重記録',
          ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _records.isEmpty
              ? const Center(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text('📋', style: TextStyle(fontSize: 48)),
                      SizedBox(height: 8),
                      Text('記録がまだありません', style: TextStyle(color: Colors.grey)),
                    ],
                  ),
                )
              : ListView.builder(
                  padding: const EdgeInsets.all(16),
                  itemCount: _records.length,
                  itemBuilder: (ctx, i) {
                    final r = _records[i];
                    return Card(
                      margin: const EdgeInsets.only(bottom: 12),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                      elevation: 0,
                      color: Colors.white,
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  DateFormat('M月d日（E）', 'ja').format(r.date),
                                  style: const TextStyle(fontWeight: FontWeight.bold),
                                ),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                  decoration: BoxDecoration(
                                    color: r.checkedCount == 5 ? const Color(0xFFB5651D) : const Color(0xFFFAEDD6),
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  child: Text(
                                    '${r.checkedCount}/5',
                                    style: TextStyle(
                                      color: r.checkedCount == 5 ? Colors.white : const Color(0xFFB5651D),
                                      fontWeight: FontWeight.bold,
                                      fontSize: 12,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 8),
                            Wrap(
                              spacing: 4,
                              children: [
                                if (r.morningFood) const _CareChip('☀️ 朝食'),
                                if (r.water) const _CareChip('💧 お水'),
                                if (r.eveningFood) const _CareChip('🌙 夕食'),
                                if (r.interaction) const _CareChip('🫶 触れ合い'),
                                if (r.cageCheck) const _CareChip('🏠 ケージ'),
                                if (r.weight != null) _CareChip('⚖️ ${r.weight}g'),
                              ],
                            ),
                            if (r.treatsGiven.isNotEmpty) ...[
                              const SizedBox(height: 4),
                              Text('おやつ: ${r.treatsGiven.join("、")}',
                                  style: const TextStyle(fontSize: 12, color: Colors.grey)),
                            ],
                            if (r.poopNote != null && r.poopNote!.isNotEmpty) ...[
                              const SizedBox(height: 4),
                              Text('💩 ${r.poopNote}',
                                  style: const TextStyle(fontSize: 12, color: Colors.grey)),
                            ],
                          ],
                        ),
                      ),
                    );
                  },
                ),
    );
  }
}

class _CareChip extends StatelessWidget {
  final String label;
  const _CareChip(this.label);

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 4),
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: const Color(0xFFF5EFE6),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Text(label, style: const TextStyle(fontSize: 12)),
    );
  }
}
