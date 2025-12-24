import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import type { Track } from "../types";

//track card component for the Queue

export function TrackCard({ track, active, onPress }: { track: Track; active?: boolean; onPress: () => void }) {
    return (
    <TouchableOpacity onPress={onPress} style={[styles.card, active && styles.active]}>
        <View style={styles.meta}>
            <Text style={[styles.title, active && styles.activeText]} numberOfLines={1}>{track.title}</Text>
            <Text style={[styles.artist, active && styles.activeText]} numberOfLines={1}>{track.artist}</Text>
        </View>
        {active && <Text style={[styles.badge, styles.activeText]}>Playing</Text>}
    </TouchableOpacity>
    );
}


const styles = StyleSheet.create({
    card: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        padding: 14,
        borderRadius: 16,
        backgroundColor: "#111827",
        borderWidth: 1,
        borderColor: "#1f2937",
        marginBottom: 10,
    },
    active: {
        backgroundColor: "#0b1020",
        borderColor: "#374151",
    },
    meta: { 
        flex: 1, 
        marginRight: 12 
    },
    title: { 
        color: "#e5e7eb", 
        fontSize: 16, 
        fontWeight: "700" 
    },
    artist: { 
        color: "#9ca3af", 
        fontSize: 13, 
        marginTop: 2 
    },
    badge: { 
        color: "#9ca3af", 
        fontWeight: "600" 
    },
    activeText: { 
        color: "#c7d2fe" 
    },
    });